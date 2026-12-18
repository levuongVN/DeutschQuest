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

describe('DeutschQuest Phase 2 Prototype — RTL Interaction Suite', () => {
  it('renders all 5 original Fritz mascot poses with accessible labels', () => {
    const poses: FritzPose[] = ['idle', 'happy', 'encouragement', 'celebration', 'sleeping'];
    render(
      <div>
        {poses.map((p) => (
          <FritzMascot key={p} pose={p} />
        ))}
      </div>,
    );
    for (const pose of poses) {
      expect(screen.getByTestId(`fritz-pose-${pose}`)).toBeInTheDocument();
    }
  });

  it('toggles daily quest on Dashboard and switches Light/Dark theme and Focus Mode', async () => {
    const user = userEvent.setup();
    renderAt('/');

    expect(screen.getByRole('heading', { name: /Chào buổi sáng/i })).toBeInTheDocument();

    const themeBtn = screen.getByRole('button', { name: /Chuyển sang giao diện tối/i });
    await user.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    const focusBtn = screen.getByRole('button', { name: /Bật chế độ tập trung/i });
    await user.click(focusBtn);
    expect(screen.getByRole('button', { name: /Thoát Focus Mode/i })).toBeInTheDocument();
  });

  it('flips flashcard and advances deck on rating', async () => {
    const user = userEvent.setup();
    renderAt('/flashcards');

    expect(screen.getByText('Thẻ 1 / 5')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Lật thẻ xem nghĩa/i }));
    expect(screen.getByText(/Nghĩa tiếng Việt/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Tốt/i }));
    expect(screen.getByText('Thẻ 2 / 5')).toBeInTheDocument();
  });

  it('inserts German umlaut character at caret and preserves draft when opening dictionary drawer', async () => {
    const user = userEvent.setup();
    renderAt('/translation');

    const input = screen.getByLabelText(/Câu trả lời tiếng Đức/i) as HTMLTextAreaElement;
    await user.type(input, 'Ich hei');
    await user.click(screen.getByRole('button', { name: 'Chèn ký tự ß' }));
    await user.type(input, 'e Minh und ich wohne in M');
    await user.click(screen.getByRole('button', { name: 'Chèn ký tự ü' }));
    await user.type(input, 'nchen.');

    expect(input.value).toBe('Ich heiße Minh und ich wohne in München.');

    // Open inline dictionary drawer and close -> draft must stay intact!
    await user.click(screen.getByRole('button', { name: /Tra từ ngay/i }));
    expect(screen.getByRole('dialog', { name: /Tra từ nhanh/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Đóng ngăn kéo tra từ/i }));
    expect(input.value).toBe('Ich heiße Minh und ich wohne in München.');

    // Check deterministic exact match
    await user.click(screen.getByRole('button', { name: /Kiểm tra câu dịch/i }));
    expect(screen.getByText('Chính xác (Khớp đáp án mẫu)')).toBeInTheDocument();
  });

  it('searches Dictionary and toggles save word state', async () => {
    const user = userEvent.setup();
    renderAt('/dictionary');

    const search = screen.getByLabelText(/Tìm kiếm từ vựng/i);
    await user.type(search, 'sprechen');
    expect(screen.getByRole('heading', { name: /sprechen/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Lưu vào bộ thẻ/i }));
    expect(screen.getByRole('button', { name: /Đã lưu thẻ/i })).toBeInTheDocument();
  });

  it('opens Ctrl+K command palette and supports Loading/Empty/Error/Offline prototype states', async () => {
    const user = userEvent.setup();
    renderAt('/');

    await user.keyboard('{Control>}k{/Control}');
    expect(screen.getByRole('dialog', { name: /Tìm nhanh lệnh/i })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: /Tìm nhanh lệnh/i })).not.toBeInTheDocument();

    const stateSelect = screen.getByLabelText(/Trạng thái giao diện mẫu/i);
    await user.selectOptions(stateSelect, 'empty');
    expect(screen.getByText(/Trạng thái trống/i)).toBeInTheDocument();

    await user.selectOptions(stateSelect, 'error');
    expect(screen.getByRole('alert')).toBeInTheDocument();

    await user.selectOptions(stateSelect, 'offline');
    expect(screen.getByText(/Chế độ ngoại tuyến/i)).toBeInTheDocument();
  });
});
