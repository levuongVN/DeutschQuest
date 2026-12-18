import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Coins, Flame, Shield, ShoppingBag, Sparkles } from 'lucide-react';
import { FritzMascot } from '@/assets/mascot/FritzMascot';
import { Badge, Button, ProgressBar } from '@/components/ui/Primitives';
import { useAuthSyncStore } from '@/store/useAuthSyncStore';
import { type GamificationProfileRecord } from '@/lib/offlineDb';
import {
  buyShopItemOfflineAtomic,
  equipOutfitOffline,
  FRITZ_SHOP_CATALOG,
  getOrCreateGamificationProfile,
} from '@/lib/learningAnalytics';

const OUTFIT_BADGES: Record<string, string> = {
  'outfit-default': 'Áo khoác xanh thám hiểm',
  'outfit-scarf': 'Khăn choàng mùa đông Berlin',
  'outfit-backpack': 'Ba lô du học Ausbildung',
};

export const RewardsPage: React.FC = () => {
  const { profile: authProfile } = useAuthSyncStore();
  const effectiveUid = authProfile?.uid ?? 'guest-local';

  const [gam, setGam] = useState<GamificationProfileRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getOrCreateGamificationProfile(effectiveUid).then((p) => {
      if (active) setGam(p);
    });
    return () => {
      active = false;
    };
  }, [effectiveUid]);

  const handleBuy = async (itemId: string) => {
    setNotice(null);
    setErrorMsg(null);
    const res = await buyShopItemOfflineAtomic(effectiveUid, itemId);
    setGam(res.profile);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Không thể mua vật phẩm.');
    } else {
      setNotice(`Mua thành công! Số dư hiện tại: ${res.profile.muenzen} Münzen.`);
    }
  };

  const handleEquip = async (outfitId: string) => {
    setNotice(null);
    setErrorMsg(null);
    const updated = await equipOutfitOffline(effectiveUid, outfitId);
    setGam(updated);
    setNotice(`Đã mặc trang phục "${OUTFIT_BADGES[outfitId] ?? outfitId}" cho cáo Fritz!`);
  };

  if (!gam) {
    return <div className="p-6 text-sm text-[var(--text-muted)]">Đang tải hồ sơ phần thưởng...</div>;
  }

  const levelProgress = gam.totalXp % 100;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Badge tone="reward" className="mb-1.5">Gamification lành mạnh · 0 tiền thật · 0 mạng sống ép buộc</Badge>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Phần thưởng &amp; Cửa hàng Cáo Fritz
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Tích lũy XP, chuỗi ngày học và Münzen ảo từ các phiên ôn tập thật để mở khóa trang phục và Streak Freeze.
          </p>
        </div>

        <div className="dq-card px-4 py-2.5 flex items-center gap-4">
          <div className="flex items-center gap-1.5 font-bold text-sm text-[var(--brand-reward)]" data-testid="rewards-muenzen-balance">
            <Coins className="h-4 w-4" aria-hidden="true" />
            <span>{gam.muenzen} Münzen</span>
          </div>
          <div className="flex items-center gap-1.5 font-bold text-sm text-[var(--brand-fox)]">
            <Flame className="h-4 w-4" aria-hidden="true" />
            <span>{gam.streakDays} ngày</span>
          </div>
          <div className="flex items-center gap-1.5 font-bold text-sm text-[var(--brand-secondary-ink)]" data-testid="rewards-freeze-count">
            <Shield className="h-4 w-4" aria-hidden="true" />
            <span>{gam.streakFreezes} Freeze</span>
          </div>
        </div>
      </div>

      {notice && (
        <div role="status" data-testid="rewards-notice" className="rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] px-4 py-2.5 text-sm font-medium text-[var(--brand-primary-ink)]">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div role="alert" data-testid="rewards-error" className="rounded-xl border border-[var(--brand-error)]/40 bg-[var(--brand-error-soft)] px-4 py-2.5 text-sm font-medium text-[var(--brand-error)]">
          {errorMsg}
        </div>
      )}

      {/* Fritz Mascot Showcase & Level Progress */}
      <section className="dq-card journal-grid-bg p-6 flex flex-col sm:flex-row items-center gap-6">
        <div className="flex flex-col items-center gap-2 shrink-0">
          <FritzMascot pose="celebration" size={108} />
          <div data-testid="equipped-outfit-badge">
            <Badge tone="mint">
              Đang mặc: {OUTFIT_BADGES[gam.equippedOutfitId] ?? gam.equippedOutfitId}
            </Badge>
          </div>
        </div>

        <div className="flex-1 w-full space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">Cấp độ hiện tại</div>
              <div className="text-2xl font-bold text-[var(--text-primary)]">
                Cấp {gam.level} · {gam.totalXp} XP
              </div>
            </div>
            <Badge tone="blue">{levelProgress}/100 XP tới cấp {gam.level + 1}</Badge>
          </div>
          <ProgressBar value={levelProgress} max={100} label="Tiến độ lên cấp tiếp theo" />

          <div className="flex flex-wrap gap-2 pt-1">
            <span className="text-xs font-semibold text-[var(--text-muted)] flex items-center gap-1">
              <Award className="h-3.5 w-3.5 text-[var(--brand-reward)]" aria-hidden="true" />
              Huy hiệu đã mở ({gam.unlockedAchievements.length}):
            </span>
            {gam.unlockedAchievements.map((ach) => (
              <Badge key={ach} tone="neutral">
                <Sparkles className="h-3 w-3 inline mr-1" aria-hidden="true" />
                {ach}
              </Badge>
            ))}
          </div>
        </div>
      </section>

      {/* Virtual Münzen Shop */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
          <h2 className="text-lg font-bold text-[var(--text-primary)]">Cửa hàng Münzen (100% ảo · 0 VND)</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FRITZ_SHOP_CATALOG.map((item) => {
            const isOwned = item.category === 'outfit' && gam.ownedItemIds.includes(item.itemId);
            const isEquipped = gam.equippedOutfitId === item.itemId;
            return (
              <div key={item.itemId} className="dq-card p-5 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-base text-[var(--text-primary)]">{item.nameVi}</h3>
                    <Badge tone={item.category === 'freeze' ? 'blue' : 'reward'}>{item.badgeText}</Badge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">{item.descriptionVi}</p>
                </div>

                <div className="flex items-center justify-end gap-2">
                  {item.category === 'outfit' && isOwned ? (
                    isEquipped ? (
                      <Badge tone="mint">
                        <CheckCircle2 className="h-3.5 w-3.5 inline mr-1" aria-hidden="true" />
                        Đang sử dụng
                      </Badge>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        data-testid={`equip-${item.itemId}`}
                        onClick={() => void handleEquip(item.itemId)}
                      >
                        Mặc cho Fritz
                      </Button>
                    )
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      data-testid={`buy-${item.itemId}`}
                      onClick={() => void handleBuy(item.itemId)}
                    >
                      Mua ({item.costMuenzen} Münzen)
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
