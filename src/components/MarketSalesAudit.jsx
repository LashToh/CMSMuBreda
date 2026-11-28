import { useState } from 'react';
import { fetchMarketSalesAudit } from '../services/api';

const currencies = ['wcoinc', 'bless', 'soul', 'chaos', 'life', 'creation', 'zen'];
const amounts = (value) => Object.entries(value || {}).map(([key, number]) =>
  `${Number(number).toLocaleString('es-AR')} ${key === 'wcoinc' ? 'WC' : key}`).join(' + ') || '—';

export default function MarketSalesAudit() {
  const [filters, setFilters] = useState({ account: '', currency: 'bless', minimum: '10', days: '30' });
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [waiting, setWaiting] = useState(false);
  const update = (event) => {
    const { name, value } = event.target;
    setFilters((current) => ({ ...current, [name]: value }));
  };
  async function search(event) {
    event.preventDefault();
    setWaiting(true);
    setError('');
    try {
      const { data } = await fetchMarketSalesAudit(filters);
      setReport(data);
    } catch (failure) { setError(failure.message); }
    finally { setWaiting(false); }
  }
  return <section className="admincp__panel">
    <h2>Ventas del mercado</h2>
    <form onSubmit={search} className="cms-grid cms-grid--4">
      <label>Cuenta <input name="account" value={filters.account} onChange={update} /></label>
      <label>Moneda <select name="currency" value={filters.currency} onChange={update}>
        <option value="">Todas</option>{currencies.map((key) => <option key={key} value={key}>{key === 'wcoinc' ? 'WC' : key}</option>)}
      </select></label>
      <label>Importe mínimo <input type="number" min="1" max="2000000000" name="minimum" value={filters.minimum} onChange={update} required /></label>
      <label>Últimos días <input type="number" min="1" max="365" name="days" value={filters.days} onChange={update} required /></label>
      <button className="btn btn--primary" disabled={waiting}>{waiting ? 'Buscando…' : 'Buscar ventas'}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {report?.spending.length > 0 && <section className="cms-alert cms-alert--info">
      <h3>Gasto acumulado por comprador y moneda</h3>
      {report.spending.map((entry) => <p key={entry.buyer + ':' + entry.currency}>
        <strong>{entry.buyer}</strong> · {BigInt(entry.amount).toLocaleString('es-AR')} {entry.currency === 'wcoinc' ? 'WC' : entry.currency} · {entry.sales} compras
      </p>)}
    </section>}
    {report?.items.length === 0 && <p>No hay ventas individuales que alcancen ese importe.</p>}
    {report?.items.map((row) => <article key={row.listingId} className="cms-alert cms-alert--info">
      <strong>{row.itemName}</strong> · <time>{new Date(row.settledAt).toLocaleString('es-AR')}</time>
      <p>Comprador {row.buyer} · Vendedor {row.seller}</p>
      <p>Pagó {amounts(row.gross)} · Impuesto {amounts(row.tax)} · Acreditado {amounts(row.net)}</p>
      <small>Objeto {row.itemId} · Lote {row.listingId}</small>
    </article>)}
  </section>;
}
