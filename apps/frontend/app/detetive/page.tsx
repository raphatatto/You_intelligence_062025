// app/cnpj/page.tsx
'use client';

import { useMemo, useState } from 'react';

type Row = Record<string, any>;

type ConsultaResponse = {
  cnpj: string;
  geocoding: { latitude: number | null; longitude: number | null };
  prefixos: { lat: string | null; lon: string | null };
  parametros: {
    decimals: number; limit: number; offset: number;
    estado: string | null; concessionaria: string | null; ano: string | null;
  };
  resultados_count: number;
  resultados_rows: Row[];
  cnpja: any;
};

const BACKEND = (process.env.NEXT_PUBLIC_BACKEND_URL || 'http://127.0.0.1:8080').replace(/\/+$/, '');
const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

function extractMonthly(row: Row, prefix: string): number[] {
  // prefix: 'ENE', 'DEM', 'DIC', 'FIC'
  return Array.from({ length: 12 }, (_, i) => {
    const k = `${prefix}_${String(i + 1).padStart(2, '0')}`;
    const v = row?.[k];
    return typeof v === 'number' ? v : Number(v ?? 0);
  });
}

function sum(a: number[]) { return a.reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0); }
function avg(a: number[]) { const f = a.filter((v) => Number.isFinite(v)); return f.length ? sum(f)/f.length : 0; }
const fmt = (n: number, d = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

function SparkBar({ values, unit, maxHint }: { values: number[], unit?: string, maxHint?: number }) {
  const max = useMemo(() => (maxHint ?? Math.max(1, ...values)), [values, maxHint]);
  return (
    <div className="space-y-1">
      {values.map((v, i) => (
        <div key={i} className="grid grid-cols-12 items-center gap-2 text-xs">
          <div className="col-span-2 text-zinc-400">{MESES[i]}</div>
          <div className="col-span-8 h-2 bg-zinc-800 rounded">
            <div className="h-2 bg-green-600 rounded" style={{ width: `${(v / max) * 100}%` }} />
          </div>
          <div className="col-span-2 text-right text-zinc-200">{fmt(v, unit ? 2 : 0)}{unit ? ` ${unit}` : ''}</div>
        </div>
      ))}
    </div>
  );
}

function Metric({ label, value, suffix, small }: { label: string; value: string; suffix?: string; small?: boolean }) {
  return (
    <div className="p-3 rounded-lg bg-zinc-900 border border-zinc-800">
      <div className="text-xs text-zinc-400">{label}</div>
      <div className={`font-semibold ${small ? 'text-base' : 'text-lg'} text-white`}>
        {value}{suffix ? <span className="ml-1 text-zinc-400 text-sm">{suffix}</span> : null}
      </div>
    </div>
  );
}

export default function CnpjPage() {
  const [cnpjInput, setCnpjInput] = useState('');
  const [data, setData] = useState<ConsultaResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function consultar() {
    try {
      setLoading(true); setErr(null); setData(null);
      const clean = cnpjInput.replace(/\D/g, '');
      if (clean.length !== 14) throw new Error('CNPJ inválido (14 dígitos)');
      const url = `${BACKEND}/v1/consulta/${clean}?decimals=3&limit=200`;
      const resp = await fetch(url, { cache: 'no-store' });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json?.detail || json?.error || 'Erro na consulta');
      setData(json as ConsultaResponse);
    } catch (e: any) {
      setErr(String(e?.message || e));
    } finally {
      setLoading(false);
    }
  }

  // Escolhe a primeira linha do join para visualizar séries (ou combine várias, se quiser)
  const linha = data?.resultados_rows?.[0] || null;

  const ENE = useMemo(() => (linha ? extractMonthly(linha, 'ENE') : []), [linha]);
  const DEM = useMemo(() => (linha ? extractMonthly(linha, 'DEM') : []), [linha]);
  const DIC = useMemo(() => (linha ? extractMonthly(linha, 'DIC') : []), [linha]);
  const FIC = useMemo(() => (linha ? extractMonthly(linha, 'FIC') : []), [linha]);

  const energiaTotal = useMemo(() => sum(ENE), [ENE]);
  const energiaMedia = useMemo(() => avg(ENE), [ENE]);
  const demandaMedia = useMemo(() => avg(DEM), [DEM]);
  const dicMed = useMemo(() => avg(DIC), [DIC]);
  const ficMed = useMemo(() => avg(FIC), [FIC]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h1 className="text-xl font-semibold">Detective — Consulta por CNPJ</h1>
          <div className="flex gap-2">
            <input
              className="w-72 rounded border border-zinc-800 bg-zinc-900 px-3 py-2 outline-none focus:ring-2 focus:ring-green-600"
              placeholder="Digite o CNPJ…"
              value={cnpjInput}
              onChange={(e) => setCnpjInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && consultar()}
            />
            <button
              onClick={consultar}
              disabled={loading || !cnpjInput.trim()}
              className="px-4 py-2 rounded bg-green-600 hover:bg-green-700 disabled:bg-zinc-700"
            >
              {loading ? 'Buscando…' : 'Consultar'}
            </button>
            <button
              onClick={() => { setCnpjInput(''); setData(null); setErr(null); }}
              className="px-3 py-2 rounded border border-zinc-800 hover:bg-zinc-900"
            >
              Limpar
            </button>
          </div>
        </header>

        {err && (
          <div className="text-sm text-red-400 border border-red-900/40 bg-red-900/10 rounded p-3">
            {err}
          </div>
        )}

        {!data && !err && (
          <div className="text-sm text-zinc-400">Digite um CNPJ e clique em <b>Consultar</b>.</div>
        )}

        {data && (
          <>
            {/* Resumo + Empresa */}
            <section className="grid md:grid-cols-3 gap-4">
              <div className="md:col-span-2 p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                <div className="text-sm text-zinc-400">Resumo</div>
                <div className="mt-2 grid sm:grid-cols-2 gap-3">
                  <Metric label="CNPJ" value={data.cnpj} small />
                  <Metric label="Resultados (linhas)" value={String(data.resultados_count)} />
                  <Metric label="Latitude" value={String(data.geocoding?.latitude ?? '—')} small />
                  <Metric label="Longitude" value={String(data.geocoding?.longitude ?? '—')} small />
                  <Metric label="Prefixos" value={`${data.prefixos?.lat ?? '—'} / ${data.prefixos?.lon ?? '—'}`} small />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                <div className="text-sm text-zinc-400 mb-1">Empresa (CNPJá)</div>
                <div className="text-lg font-semibold">{data.cnpja?.name || '—'}</div>
                <div className="text-sm text-zinc-400">{data.cnpja?.alias || '—'}</div>
                <div className="mt-2 text-sm">{data.cnpja?.address || '—'}</div>
                <div className="mt-1 text-xs text-zinc-400">
                  Natureza: {data.cnpja?.['nature.text'] || '—'} · Status: {data.cnpja?.['status.text'] || '—'}
                </div>
              </div>
            </section>

            {/* Energia (kWh) e Demanda (kW) */}
            <section className="grid lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-sm text-zinc-400">Energia (kWh) — ENE_01..12</div>
                  <div className="flex gap-2">
                    <Metric label="Total" value={fmt(energiaTotal, 0)} suffix="kWh" small />
                    <Metric label="Média/mês" value={fmt(energiaMedia, 0)} suffix="kWh" small />
                  </div>
                </div>
                {ENE.length ? (
                  <SparkBar values={ENE} unit="kWh" />
                ) : (
                  <div className="text-sm text-zinc-500">Sem dados de energia nesta linha.</div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-sm text-zinc-400">Demanda (kW) — DEM_01..12</div>
                  <Metric label="Média/mês" value={fmt(demandaMedia, 2)} suffix="kW" small />
                </div>
                {DEM.length ? (
                  <SparkBar values={DEM} unit="kW" />
                ) : (
                  <div className="text-sm text-zinc-500">Sem dados de demanda nesta linha.</div>
                )}
              </div>
            </section>

            {/* DIC / FIC (horas/interrupções) */}
            <section className="grid lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-sm text-zinc-400">DIC (horas) — DIC_01..12</div>
                  <Metric label="Média anual" value={fmt(dicMed, 3)} suffix="h" small />
                </div>
                {DIC.length ? (
                  <SparkBar values={DIC} unit="h" maxHint={Math.max(1, ...DIC, ...FIC)} />
                ) : (
                  <div className="text-sm text-zinc-500">Sem dados de DIC nesta linha.</div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-sm text-zinc-400">FIC (interrupções) — FIC_01..12</div>
                  <Metric label="Média anual" value={fmt(ficMed, 3)} small />
                </div>
                {FIC.length ? (
                  <SparkBar values={FIC} maxHint={Math.max(1, ...DIC, ...FIC)} />
                ) : (
                  <div className="text-sm text-zinc-500">Sem dados de FIC nesta linha.</div>
                )}
              </div>
            </section>

            {/* Tabela do join (primeiras 50 linhas) */}
            <section className="p-4 rounded-xl bg-zinc-900 border border-zinc-800">
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm text-zinc-400">UCMT + PONNOT (amostra)</div>
                <div className="text-xs text-zinc-500">Mostrando até 50 linhas</div>
              </div>
              {data.resultados_rows?.length ? (
                <div className="overflow-auto border border-zinc-800 rounded">
                  <table className="min-w-[900px] w-full text-xs">
                    <thead className="bg-zinc-950">
                      <tr>
                        {Object.keys(data.resultados_rows[0]).map((k) => (
                          <th key={k} className="text-left px-3 py-2 border-b border-zinc-800 text-zinc-300">{k}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.resultados_rows.slice(0, 50).map((row, i) => (
                        <tr key={i} className="hover:bg-zinc-800/50">
                          {Object.keys(data.resultados_rows[0]).map((k) => (
                            <td key={k} className="px-3 py-2 border-b border-zinc-800 text-zinc-200">
                              {String(row[k] ?? '')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-sm text-zinc-500">Sem linhas para este CNPJ.</div>
              )}
            </section>

            {/* Parâmetros (debug) */}
            <details className="p-4 rounded-xl bg-zinc-900 border border-zinc-800">
              <summary className="cursor-pointer text-sm text-zinc-300">Parâmetros / Payload bruto</summary>
              <div className="mt-3 grid md:grid-cols-2 gap-4">
                <pre className="text-[11px] overflow-x-auto p-3 bg-zinc-950 border border-zinc-800 rounded">{JSON.stringify(data.parametros, null, 2)}</pre>
                <pre className="text-[11px] overflow-x-auto p-3 bg-zinc-950 border border-zinc-800 rounded">{JSON.stringify(data, null, 2)}</pre>
              </div>
            </details>
          </>
        )}
      </div>
    </div>
  );
}
