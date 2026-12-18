import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { PrototypeProvider } from '@/context/PrototypeContext';
import { AppRoutes } from '@/App';
import { FritzMascot, type FritzPose } from '@/assets/mascot/FritzMascot';

function renderAt(initialRoute: string) {
  return render(
    <PrototypeProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AppRoutes />
      </MemoryRouter>
    </PrototypeProvider>,
  );
}

function hexToLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = hexToLuminance(hex1);
  const l2 = hexToLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('DeutschQuest Phase 2.1 Final Polish — RTL & Contrast Suite', () => {
  it('meets WCAG AA (>= 4.5:1) contrast across Light and Dark semantic color pairs', () => {
    const pairs: [string, string, string][] = [
      ['Light primary text on canvas', '#172536', '#f4f8fb'],
      ['Light secondary text on surface', '#41566c', '#ffffff'],
      ['Light primary button', '#ffffff', '#09795d'],
      ['Light fox badge', '#8c3408', '#fff0e5'],
      ['Light reward badge', '#7d5000', '#fef6dc'],
      ['Light der pill', '#144199', '#e5f0ff'],
      ['Light die pill', '#991a3e', '#fdebf0'],
      ['Light das pill', '#075943', '#e0f5ee'],
      ['Dark primary text on surface', '#ecf3fa', '#131f2e'],
      ['Dark secondary text on surface', '#a7bbcf', '#131f2e'],
      ['Dark primary button', '#05221a', '#29d4a4'],
      ['Dark fox badge', '#ffba8e', '#382113'],
      ['Dark reward badge', '#ffd646', '#332910'],
    ];
    for (const [label, fg, bg] of pairs) {
      expect(contrastRatio(fg, bg), `${label} contrast < 4.5`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('renders all 5 original Fritz mascot poses and has zero invalid nested Link/Button HTML', () => {
    const poses: FritzPose[] = ['idle', 'happy', 'encouragement', 'celebration', 'sleeping'];
    const { container } = render(
      <div>
        {poses.map((p) => (
          <FritzMascot key={p} pose={p} />
        ))}
      </div>,
    );
    for (const pose of poses) {
      expect(screen.getByTestId(`fritz-pose-${pose}`)).toBeInTheDocument();
    }
    expect(container.querySelectorAll('a button, button a')).toHaveLength(0);

    const { container: dashContainer } = renderAt('/');
    expect(dashContainer.querySelectorAll('a button, button a')).toHaveLength(0);
  });

  it('records EVERY flashcard rating across full 5-card session (multiple Again/Hard cards preserved)', async () => {
    const user = userEvent.setup();
    renderAt('/flashcards');

    // Card 1 (Name): Again | Card 2 (heißen): Good | Card 3 (wohnen): Hard | Card 4 (sprechen): Easy | Card 5 (Ausbildung): Good
    const ratings = ['Học lại', 'Tốt', 'Khó', 'Rất dễ', 'Tốt'];
    for (const label of ratings) {
      await user.click(screen.getByRole('button', { name: /Lật thẻ xem nghĩa/i }));
      await user.click(screen.getByRole('button', { name: new RegExp(label, 'i') }));
    }

    expect(screen.getByTestId('result-breakdown')).toHaveTextContent('Đúng 3/5 · Cần xem lại 1 · Cần ôn lại 1');
    expect(screen.getByTestId('result-mistakes-heading')).toHaveTextContent('Mục cần ôn lại (2)');
    const mistakesList = screen.getByTestId('result-mistakes-list');
    expect(mistakesList).toHaveTextContent('der Name');
    expect(mistakesList).toHaveTextContent('wohnen');
    expect(mistakesList).not.toHaveTextContent('Ausbildung');
  });

  it('Translation: Q1 wrong + Q2 right accurately reports Q1 as mistake (not just last item)', async () => {
    const user = userEvent.setup();
    renderAt('/translation');

    // Q1: intentionally wrong
    const input1 = screen.getByLabelText(/Câu tiếng Đức của bạn/i) as HTMLTextAreaElement;
    await user.type(input1, 'Ich bin Haus.');
    await user.click(screen.getByRole('button', { name: /Kiểm tra câu dịch/i }));
    expect(screen.getByTestId('translation-outcome-incorrect')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Câu tiếp theo/i }));

    // Q2: correct
    const input2 = screen.getByLabelText(/Câu tiếng Đức của bạn/i) as HTMLTextAreaElement;
    await user.type(input2, 'Sprichst du Deutsch?');
    await user.click(screen.getByRole('button', { name: /Kiểm tra câu dịch/i }));
    expect(screen.getByTestId('translation-outcome-correct')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Xem tổng kết bài/i }));

    expect(screen.getByTestId('result-breakdown')).toHaveTextContent('Đúng 1/2 · Cần ôn lại 1');
    expect(screen.getByTestId('result-mistakes-list')).toHaveTextContent('Tôi tên là Minh và tôi sống ở München.');
    expect(screen.getByTestId('result-mistakes-list')).not.toHaveTextContent('Bạn có nói tiếng Đức không?');
  });

  it('Translation: Q1 right + Q2 wrong preserves draft & hints across Dictionary AND Grammar drawers', async () => {
    const user = userEvent.setup();
    renderAt('/translation');

    // Show hint 1 and type Q1 with umlaut/ß toolbar
    await user.click(screen.getByRole('button', { name: /Gợi ý \(0\/3\)/i }));
    expect(screen.getByText(/Gợi ý mức 1 \/ 3/i)).toBeInTheDocument();

    const input = screen.getByLabelText(/Câu tiếng Đức của bạn/i) as HTMLTextAreaElement;
    await user.type(input, 'Ich hei');
    await user.click(screen.getByRole('button', { name: 'Chèn ký tự ß' }));
    await user.type(input, 'e Minh und ich wohne in M');
    await user.click(screen.getByRole('button', { name: 'Chèn ký tự ü' }));
    await user.type(input, 'nchen.');

    // Open Dictionary Drawer & close with Escape -> draft & hint preserved!
    await user.click(screen.getByRole('button', { name: /Tra từ ngay/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(input.value).toBe('Ich heiße Minh und ich wohne in München.');
    expect(screen.getByText(/Gợi ý mức 1 \/ 3/i)).toBeInTheDocument();

    // Open Grammar Drawer & close -> draft & hint STILL preserved!
    await user.click(screen.getByRole('button', { name: /^Ngữ pháp$/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Đóng ngăn kéo ngữ pháp/i }));
    expect(input.value).toBe('Ich heiße Minh und ich wohne in München.');
    expect(screen.getByText(/Gợi ý mức 1 \/ 3/i)).toBeInTheDocument();

    // Q1 correct -> move to Q2 wrong
    await user.click(screen.getByRole('button', { name: /Kiểm tra câu dịch/i }));
    expect(screen.getByTestId('translation-outcome-correct')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Câu tiếp theo/i }));

    const input2 = screen.getByLabelText(/Câu tiếng Đức của bạn/i) as HTMLTextAreaElement;
    await user.type(input2, 'Du sprechen?');
    await user.click(screen.getByRole('button', { name: /Kiểm tra câu dịch/i }));
    await user.click(screen.getByRole('button', { name: /Xem tổng kết bài/i }));

    expect(screen.getByTestId('result-breakdown')).toHaveTextContent('Đúng 1/2 · Cần ôn lại 1');
    expect(screen.getByTestId('result-mistakes-list')).toHaveTextContent('Bạn có nói tiếng Đức không?');
    expect(screen.getByTestId('result-mistakes-list')).not.toHaveTextContent('Tôi tên là Minh');
  });

  it('opens Ctrl+K command palette and switches Prototype UI states via state sheet', async () => {
    const user = userEvent.setup();
    renderAt('/');

    await user.keyboard('{Control>}k{/Control}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Mở bộ chọn trạng thái Prototype/i }));
    await user.click(screen.getByRole('button', { name: /Trạng thái: Empty/i }));
    expect(screen.getByText(/Trạng thái trống/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Mở bộ chọn trạng thái Prototype/i }));
    await user.click(screen.getByRole('button', { name: /Trạng thái: Error/i }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('Phase 2.1 regression: editing translation answer after grading invalidates old outcome and requires re-grade', async () => {
    const user = userEvent.setup();
    renderAt('/translation');

    const input = screen.getByLabelText(/Câu tiếng Đức của bạn/i) as HTMLTextAreaElement;
    await user.type(input, 'Ich heiße Minh und ich wohne in München.');
    await user.click(screen.getByRole('button', { name: /Kiểm tra câu dịch/i }));
    expect(screen.getByTestId('translation-outcome-correct')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Câu tiếp theo/i })).toBeInTheDocument();

    // Now edit the answer after grading -> old outcome & "Câu tiếp theo" MUST disappear, forcing re-grade!
    await user.clear(input);
    await user.type(input, 'Ich bin Haus.');
    expect(screen.queryByTestId('translation-outcome-correct')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Câu tiếp theo/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Kiểm tra câu dịch/i })).toBeInTheDocument();

    // Re-grade now marks it incorrect (never carries stale correct outcome)
    await user.click(screen.getByRole('button', { name: /Kiểm tra câu dịch/i }));
    expect(screen.getByTestId('translation-outcome-incorrect')).toBeInTheDocument();
  });

  it('Phase 2.1 regression: Dictionary Drawer and Grammar Drawer restore focus back to trigger on close', async () => {
    const user = userEvent.setup();
    renderAt('/translation');

    const dictTrigger = screen.getByRole('button', { name: /Tra từ ngay/i });
    await user.click(dictTrigger);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(dictTrigger);

    const grammarTrigger = screen.getByRole('button', { name: /^Ngữ pháp$/i });
    await user.click(grammarTrigger);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Đóng ngăn kéo ngữ pháp/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(grammarTrigger);
  });
});
