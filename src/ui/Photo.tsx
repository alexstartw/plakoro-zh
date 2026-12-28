import { useRef, useState, type CSSProperties } from 'react';
import { POKEMON } from '../data/pokemon';
import { ENERGY_COLOR } from '../domain/labels';
import { koroImage } from './assets';
import { photoToDataUrl } from './image';

/** 角色骰照片；沒有照片時顯示屬性色的文字頭像 */
export function KoroAvatar({ pokemonId, photo, size = 56 }: { pokemonId: string; photo?: string; size?: number }) {
  const p = POKEMON[pokemonId];
  const style = { '--type': ENERGY_COLOR[p.type], width: size, height: size } as CSSProperties;
  const src = photo ?? koroImage(pokemonId);
  return src
    ? <img className="avatar" src={src} alt={`${p.nameZh} 角色骰`} style={style} />
    : <span className="avatar placeholder" style={{ ...style, fontSize: size * 0.42 }} aria-hidden>{p.nameZh.slice(0, 1)}</span>;
}

interface PickerProps {
  pokemonId: string;
  photo?: string;
  onChange: (dataUrl: string | null) => void;
}

export function PhotoPicker({ pokemonId, photo, onChange }: PickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handle = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await photoToDataUrl(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : '上傳失敗');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div className="photo-picker">
      <KoroAvatar pokemonId={pokemonId} photo={photo} size={72} />
      <div className="photo-actions">
        <button className="btn small" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? '處理中…' : photo ? '更換角色骰照片' : '📷 上傳角色骰照片'}
        </button>
        {photo && <button className="link" onClick={() => onChange(null)}>移除</button>}
        <span className="muted">照片只存在這台裝置</span>
        {error && <span className="error">{error}</span>}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => handle(e.target.files?.[0])}
      />
    </div>
  );
}
