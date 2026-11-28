import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaBell } from 'react-icons/fa';
import { useTranslation } from '../context/LanguageContext';
import { fetchMarketNotifications, markMarketNotificationRead } from '../services/api';
import './MarketNotifications.scss';

const targets = {
  offer_received: ['offers', 'noticeOffer'],
  sold: ['history', 'noticeSold'],
  expired: ['my', 'noticeExpired'],
};

export default function MarketNotifications() {
  const { t, locale } = useTranslation();
  const [feed, setFeed] = useState(null);
  const [open, setOpen] = useState(false);
  const [arrival, setArrival] = useState(null);
  const [sound, setSound] = useState(() => localStorage.getItem('breda-market-sound') !== 'off');
  const audio = useRef(null);
  const latest = useRef(null);
  const panel = useRef(null);

  function playSound() {
    if (!audio.current || !audio.current.paused) return;
    audio.current.currentTime = 0;
    audio.current.play().catch(() => {});
  }

  useEffect(() => {
    let alive = true;
    let loading = false;
    async function poll() {
      if (document.hidden || loading) return;
      loading = true;
      try {
        const { data } = await fetchMarketNotifications();
        if (!alive) return;
        const newest = data.items[0]?.id;
        const unreadNew = latest.current && data.items.find((item) => !item.read && BigInt(item.id) > BigInt(latest.current));
        if (unreadNew) {
          setArrival(unreadNew);
          if (sound) playSound();
        }
        if (newest) latest.current = newest;
        else if (latest.current === null) latest.current = '0';
        setFeed(data);
      } catch { /* Retry on the next visible poll. */ }
      finally { loading = false; }
    }
    void poll();
    const interval = window.setInterval(poll, 20_000);
    document.addEventListener('visibilitychange', poll);
    return () => {
      alive = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [sound]);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event) => { if (!panel.current?.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  useEffect(() => {
    if (!arrival) return;
    const timer = window.setTimeout(() => setArrival(null), 6500);
    return () => window.clearTimeout(timer);
  }, [arrival]);

  const mark = async (id) => {
    try { const { data } = await markMarketNotificationRead(id); setFeed(data); }
    catch { /* Keep the badge until the change is confirmed. */ }
  };

  if (!import.meta.env.VITE_FEATURE_PLAYER_MARKET && !feed) return null;
  return <div className="market-notifications" ref={panel}>
    <audio ref={audio} src="/assets/market/market_jewel.wav?v=2" preload="auto" />
    <button type="button" className="market-notifications__bell" aria-label={t('market.notifications')} aria-expanded={open}
      onClick={() => setOpen((value) => !value)}>
      <FaBell aria-hidden="true" />{feed?.unread > 0 && <span>{Math.min(feed.unread, 99)}</span>}
    </button>
    {arrival && targets[arrival.type] && <div className="market-notifications__arrival" role="status">
      <Link to={'/market?tab=' + targets[arrival.type][0]} onClick={() => {
        setArrival(null);
        setOpen(false);
        void mark(arrival.id);
      }}>
        <strong>{t('market.' + targets[arrival.type][1])}</strong>
        <span>{arrival.itemName}</span>
      </Link>
      <button type="button" onClick={() => setArrival(null)} aria-label={t('market.close')}>×</button>
    </div>}
    {open && <section className="market-notifications__panel" aria-label={t('market.notifications')}>
      <header><strong>{t('market.notifications')}</strong><button type="button" aria-pressed={sound} onClick={() => {
        const enabled = !sound;
        setSound(enabled);
        localStorage.setItem('breda-market-sound', enabled ? 'on' : 'off');
        if (enabled) playSound();
      }}>{t('market.notificationSound')} {sound ? '✓' : '·'}</button></header>
      {feed?.unread > 0 && <button type="button" onClick={() => mark(null)}>{t('market.notificationsReadAll')}</button>}
      {!feed?.items.length && <p>{t('market.notificationsEmpty')}</p>}
      {feed?.items.map((item) => {
        const target = targets[item.type];
        if (!target) return null;
        return <Link to={`/market?tab=${target[0]}`} key={item.id} className={item.read ? '' : 'is-unread'}
          onClick={() => { setOpen(false); if (!item.read) void mark(item.id); }}>
          <strong>{t(`market.${target[1]}`)}</strong>
          <span>{item.itemName}</span>
          <time dateTime={item.at}>{new Date(item.at).toLocaleString(locale)}</time>
        </Link>;
      })}
    </section>}
  </div>;
}
