import { useEffect, useRef, useState } from 'react'
import { ArrowUpDown, RefreshCw, WifiOff } from 'lucide-react'
import { Chip, Spinner } from './ui'
import { useFx, useOnline } from '../lib/hooks'
import { useTrip } from '../lib/store'

/** Handy amounts to check against without typing. */
const QUICK = [5, 10, 20, 50, 100]

/**
 * Two-way SGD ⇄ home-currency converter.
 *
 * Deliberately built on the rate `useFx()` already caches rather than its own
 * fetch: the rate is free, refreshed at most twice a day, and — the point —
 * **the last one stays usable with no signal**, which is when you are actually
 * standing in a shop doing mental arithmetic. The stale date is always shown
 * rather than hidden, so a cached rate is never mistaken for a live one.
 */
export function Converter() {
  const home = useTrip((s) => s.setup.homeCurrency)
  const { fx, loading, refresh } = useFx()
  const online = useOnline()

  const [sgd, setSgd] = useState('10')
  const [reversed, setReversed] = useState(false)
  const lastEdited = useRef<'sgd' | 'home'>('sgd')
  const [homeAmt, setHomeAmt] = useState('')

  const rate = fx?.rate ?? null

  // Whichever box was typed in drives the other.
  useEffect(() => {
    if (rate == null) return
    if (lastEdited.current === 'sgd') {
      const n = parseFloat(sgd)
      setHomeAmt(isFinite(n) ? (n * rate).toFixed(2) : '')
    } else {
      const n = parseFloat(homeAmt)
      setSgd(isFinite(n) ? (n / rate).toFixed(2) : '')
    }
  }, [sgd, homeAmt, rate])

  const clean = (v: string) => v.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')

  const top = reversed
    ? { code: home, value: homeAmt, set: (v: string) => { lastEdited.current = 'home'; setHomeAmt(clean(v)) } }
    : { code: 'SGD', value: sgd, set: (v: string) => { lastEdited.current = 'sgd'; setSgd(clean(v)) } }
  const bottom = reversed
    ? { code: 'SGD', value: sgd, set: (v: string) => { lastEdited.current = 'sgd'; setSgd(clean(v)) } }
    : { code: home, value: homeAmt, set: (v: string) => { lastEdited.current = 'home'; setHomeAmt(clean(v)) } }

  const stale = fx ? Date.now() - fx.fetchedAt > 1000 * 60 * 60 * 24 : false

  return (
    <div className="card p-4">
      <div className="flex items-center gap-2">
        <div className="lbl">Convert</div>
        {fx && (
          <Chip tone={stale ? 'alert' : 'mute'}>
            1 SGD = {fx.rate.toFixed(2)} {fx.quote}
          </Chip>
        )}
        <button
          onClick={() => refresh()}
          aria-label="Refresh rate"
          disabled={!online || loading}
          className="ml-auto text-mute-2 disabled:opacity-40"
        >
          {loading ? <Spinner size={12} /> : <RefreshCw size={12} />}
        </button>
      </div>

      <div className="relative mt-3 space-y-2">
        <Row {...top} />
        <Row {...bottom} />

        <button
          onClick={() => setReversed((r) => !r)}
          aria-label="Swap direction"
          className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-line-2 bg-ink text-gold active:scale-90 transition-transform"
        >
          <ArrowUpDown size={15} />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {QUICK.map((q) => (
          <button
            key={q}
            onClick={() => {
              lastEdited.current = 'sgd'
              setSgd(String(q))
              setReversed(false)
            }}
            className="rounded-lg border border-line px-2.5 py-1 font-mono text-[11px] text-mute"
          >
            S${q}
          </button>
        ))}
      </div>

      <p className="mt-2.5 text-[11px] leading-snug text-mute-2">
        {!fx ? (
          'No rate yet — connect once and it is cached for offline use.'
        ) : (
          <>
            Rate from {fx.asOf}
            {stale && ' — over a day old'}
            {!online && (
              <>
                {' '}
                <WifiOff size={10} className="inline" /> offline, using the cached rate
              </>
            )}
            . Indicative only; cards and ATMs add their own spread.
          </>
        )}
      </p>
    </div>
  )
}

function Row({
  code,
  value,
  set,
}: {
  code: string
  value: string
  set: (v: string) => void
}) {
  return (
    <label className="flex items-center gap-3 rounded-xl border border-line bg-ink-2/60 px-3.5 py-3">
      <span className="disp w-12 shrink-0 text-[15px] text-mute">{code}</span>
      <input
        value={value}
        onChange={(e) => set(e.target.value)}
        inputMode="decimal"
        placeholder="0.00"
        aria-label={`Amount in ${code}`}
        className="min-w-0 flex-1 bg-transparent pr-10 text-right disp text-[28px] text-gold placeholder:text-mute-2"
      />
    </label>
  )
}
