import { useState } from 'react';
import { Landmark, Compass, Utensils } from 'lucide-react';

const STICKER_PACKS = [
  {
    id: 'money',
    name: 'Splitting & Money 💸',
    icon: Landmark,
    stickers: [
      { name: 'Flying Cash', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f4b8.svg' },
      { name: 'Credit Card', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f4b3.svg' },
      { name: 'Money Bag', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f4b0.svg' },
      { name: 'Chart Up', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f4c8.svg' },
      { name: 'Gold Coin', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1fa99.svg' },
      { name: 'Money Face', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f911.svg' },
    ]
  },
  {
    id: 'travel',
    name: 'Holiday & Fun 🏖',
    icon: Compass,
    stickers: [
      { name: 'Beach', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f3d6.svg' },
      { name: 'Scooter', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f6f5.svg' },
      { name: 'Beers', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f37a.svg' },
      { name: 'Party Popper', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f389.svg' },
      { name: 'Camera', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f4f7.svg' },
      { name: 'Palm Tree', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f332.svg' },
    ]
  },
  {
    id: 'food',
    name: 'Food & Cafe ☕',
    icon: Utensils,
    stickers: [
      { name: 'Coffee', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/2615.svg' },
      { name: 'Pizza', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f355.svg' },
      { name: 'Burger', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f354.svg' },
      { name: 'Ice Cream', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f368.svg' },
      { name: 'Taco', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f32e.svg' },
      { name: 'Donut', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f369.svg' },
    ]
  }
];

const StickerPicker = ({ onSelectSticker, onClose }) => {
  const [activePackId, setActivePackId] = useState('money');

  const activePack = STICKER_PACKS.find(p => p.id === activePackId) || STICKER_PACKS[0];

  return (
    <div 
      className="glass-panel" 
      style={{ 
        position: 'absolute', 
        bottom: '60px', 
        right: '10px', 
        width: '280px', 
        padding: '0.75rem', 
        borderRadius: '12px', 
        zIndex: 1010,
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
        border: '1px solid var(--border-light)',
        background: 'rgba(10, 15, 30, 0.95)',
        backdropFilter: 'blur(20px)'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.5rem' }}>
        <span style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--primary)' }}>Sticker Packs</span>
        <button 
          onClick={onClose} 
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.8rem' }}
        >
          Close
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '4px', marginBottom: '0.75rem' }}>
        {STICKER_PACKS.map(pack => {
          const Icon = pack.icon;
          const isActive = pack.id === activePackId;
          return (
            <button
              key={pack.id}
              onClick={() => setActivePackId(pack.id)}
              style={{
                flex: 1,
                padding: '6px',
                borderRadius: '6px',
                border: 'none',
                background: isActive ? 'var(--primary)' : 'rgba(255,255,255,0.05)',
                color: isActive ? 'white' : 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s'
              }}
              title={pack.name}
            >
              <Icon size={16} />
            </button>
          );
        })}
      </div>

      {/* Stickers Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', maxHeight: '180px', overflowY: 'auto', padding: '4px' }}>
        {activePack.stickers.map((sticker, idx) => (
          <div
            key={idx}
            onClick={() => {
              onSelectSticker(sticker);
              if (onClose) onClose();
            }}
            style={{
              padding: '8px',
              borderRadius: '8px',
              background: 'rgba(255,255,255,0.02)',
              border: '1px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s',
            }}
            className="sticker-item-hover"
          >
            <img 
              src={sticker.url} 
              alt={sticker.name} 
              style={{ width: '40px', height: '40px', objectFit: 'contain' }}
              loading="lazy"
            />
          </div>
        ))}
      </div>

      <style>{`
        .sticker-item-hover:hover {
          background: rgba(59, 130, 246, 0.15) !important;
          border-color: rgba(59, 130, 246, 0.3) !important;
          transform: scale(1.05);
        }
      `}</style>
    </div>
  );
};

export default StickerPicker;
