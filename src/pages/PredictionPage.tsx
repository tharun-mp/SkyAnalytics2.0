import { useMemo, useState } from 'react';
import { BrainCircuit, Play, Loader2, Gauge, BarChart3 } from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import PageHeader from '@/components/PageHeader';
import ChartCard from '@/components/ChartCard';
import { CHART } from '@/components/chartPalette';
import {
  buildSamples,
  splitSamples,
  trainModelAsync,
  evaluate,
  predict,
  featureImportance,
  AIRLINE_LIST,
  AIRPORT_CODE_LIST,
  CLASSES,
  type EvaluationMetrics,
  type TrainedModel,
  type FeatureVector,
} from '@/data/model';
import { AIRPORT_LOOKUP } from '@/data/dataset';
import { MONTH_LABELS } from '@/data/analytics';

const tooltipStyle = {
  backgroundColor: '#0b1426',
  border: '1px solid #1b2f52',
  borderRadius: '0.75rem',
  color: '#d3e0f5',
  fontSize: '12px',
};

const CLASS_COLOR = [CHART.green, CHART.amber, CHART.rose];

interface PredictionInput {
  airline: string;
  source: string;
  destination: string;
  hour: string;
  month: number;
  distance: number;
}

export default function PredictionPage() {
  const [model, setModel] = useState<TrainedModel | null>(null);
  const [metrics, setMetrics] = useState<EvaluationMetrics | null>(null);
  const [lossHist, setLossHist] = useState<{ epoch: number; loss: number }[]>([]);
  const [training, setTraining] = useState(false);
  const [progress, setProgress] = useState(0);

  const [input, setInput] = useState<PredictionInput>({
    airline: AIRLINE_LIST[0],
    source: AIRPORT_CODE_LIST[0],
    destination: AIRPORT_CODE_LIST[1],
    hour: '08:00',
    month: new Date().getMonth(),
    distance: estimateDistance(AIRPORT_CODE_LIST[0], AIRPORT_CODE_LIST[1]),
  });
  const [prediction, setPrediction] = useState<{ probs: number[]; predicted: number } | null>(null);

  const samples = useMemo(() => buildSamples(), []);
  const sameAirport = input.source === input.destination;

  const train = async () => {
    setTraining(true);
    setProgress(0);
    setModel(null);
    setMetrics(null);
    setPrediction(null);

    await new Promise((r) => setTimeout(r, 30));

    const { train: tr, test } = splitSamples(samples, 0.2);
    const hist: { epoch: number; loss: number }[] = [];
    const epochs = 140;
    const m = await trainModelAsync(tr, epochs, 0.3, 0.001, (epoch, loss) => {
      hist.push({ epoch, loss });
      setProgress(Math.round(((epoch + 1) / epochs) * 100));
    });
    const ev = evaluate(m, test);
    setModel(m);
    setMetrics(ev);
    setLossHist(hist);
    setTraining(false);
    setProgress(100);
  };

  const updateRoute = (source: string, destination: string) => {
    setInput((prev) => ({
      ...prev,
      source,
      destination,
      distance: estimateDistance(source, destination),
    }));
  };

  const runPrediction = () => {
    if (!model || sameAirport) return;
    const parsedHour = Number(input.hour.slice(0, 2));
    const hour = Number.isFinite(parsedHour) ? Math.min(23, Math.max(0, parsedHour)) : 8;
    const fv: FeatureVector = {
      airlineIdx: AIRLINE_LIST.indexOf(input.airline),
      sourceIdx: AIRPORT_CODE_LIST.indexOf(input.source),
      destIdx: AIRPORT_CODE_LIST.indexOf(input.destination),
      hour,
      month: input.month,
      distance: Math.max(50, input.distance || 800),
    };
    setPrediction(predict(model, fv));
  };

  const importance = useMemo(() => (model ? featureImportance(model) : []), [model]);

  return (
    <div>
      <PageHeader
        title="Flight Delay Prediction (Machine Learning)"
        description="A softmax regression classifier trained on the synthetic dataset predicts a delay category. The model trains live in your browser (mirrors backend/ml/train_model.py)."
        icon={<BrainCircuit size={22} />}
        actions={
          <button type="button" className="btn-primary" onClick={train} disabled={training}>
            {training ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Training… {progress}%
              </>
            ) : (
              <>
                <Play size={16} /> {model ? 'Retrain Model' : 'Train Model'}
              </>
            )}
          </button>
        }
      />

      {/* Explanation banner */}
      <div className="card p-4 mb-4 animate-fadeIn">
        <div className="flex items-start gap-3 text-sm">
          <Gauge size={18} className="text-accent mt-0.5 shrink-0" />
          <p className="text-navy-300 leading-relaxed">
            The browser implementation mirrors <code className="text-accent font-mono text-xs">backend/ml/train_model.py</code> which uses scikit-learn&apos;s
            LogisticRegression with one-hot encoded carriers/airports. Features: airline, source airport, destination airport, scheduled departure hour, month and distance.
            Target classes: <span className="text-accent-green">On Time</span> (≤15 min), <span className="text-accent-amber">Short Delay</span> (16–45 min), <span className="text-accent-rose">Long Delay</span> (&gt;45 min / cancelled).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Prediction form */}
        <ChartCard title="Predict a Flight" subtitle="Enter flight details to estimate the delay category">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="label">Airline</label>
              <select className="input" value={input.airline} onChange={(e) => setInput({ ...input, airline: e.target.value })} disabled={!model}>
                {AIRLINE_LIST.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Source Airport</label>
              <select className="input" value={input.source} onChange={(e) => updateRoute(e.target.value, input.destination)} disabled={!model}>
                {AIRPORT_CODE_LIST.map((c) => <option key={c} value={c}>{c} — {AIRPORT_LOOKUP[c]?.city}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Destination Airport</label>
              <select className="input" value={input.destination} onChange={(e) => updateRoute(input.source, e.target.value)} disabled={!model}>
                {AIRPORT_CODE_LIST.map((c) => <option key={c} value={c}>{c} — {AIRPORT_LOOKUP[c]?.city}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Departure Time</label>
              <input type="time" className="input" value={input.hour} onChange={(e) => setInput({ ...input, hour: e.target.value })} disabled={!model} />
            </div>
            <div>
              <label className="label">Month</label>
              <select className="input" value={input.month} onChange={(e) => setInput({ ...input, month: Number(e.target.value) })} disabled={!model}>
                {MONTH_LABELS.map((label, idx) => (
                  <option key={label} value={idx}>{label}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Route Distance (miles)</label>
              <input
                type="number"
                min={50}
                max={5000}
                className="input"
                value={input.distance}
                onChange={(e) => setInput({ ...input, distance: Number(e.target.value) })}
                disabled={!model}
              />
            </div>
          </div>

          {sameAirport && (
            <p className="mt-3 text-xs text-accent-amber">Source and destination airports must be different.</p>
          )}

          <button type="button" className="btn-primary mt-4 w-full" onClick={runPrediction} disabled={!model || sameAirport}>
            <Play size={16} /> Predict Delay
          </button>

          {!model && (
            <p className="mt-3 text-xs text-navy-400">Train the model first to enable predictions.</p>
          )}

          {prediction && (
            <div className="mt-5 space-y-3 animate-fadeIn">
              <div className="rounded-xl bg-navy-850/60 border border-navy-700/50 p-4 text-center">
                <p className="text-xs text-navy-400 uppercase tracking-wider">Predicted Delay Category</p>
                <p className="text-2xl font-bold mt-1" style={{ color: CLASS_COLOR[prediction.predicted] }}>
                  {CLASSES[prediction.predicted]}
                </p>
              </div>
              <div className="space-y-2">
                {CLASSES.map((c, i) => (
                  <div key={c}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-navy-200">{c}</span>
                      <span className="text-navy-300 tabular-nums">{(prediction.probs[i] * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-navy-800 overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${prediction.probs[i] * 100}%`, background: CLASS_COLOR[i] }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ChartCard>

        {/* Metrics */}
        <ChartCard title="Model Evaluation" subtitle="Performance on the 20% test split">
          {!metrics ? (
            <div className="h-full min-h-[240px] flex items-center justify-center text-navy-400 text-sm">
              {training ? `Training… ${progress}%` : 'Train the model to view metrics.'}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Accuracy" value={`${(metrics.accuracy * 100).toFixed(1)}%`} accent="text-accent" />
                <Stat label="Macro F1" value={metrics.macroF1.toFixed(3)} accent="text-accent-teal" />
              </div>
              <div className="overflow-x-auto scroll-area">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-navy-400 border-b border-navy-700/60">
                      <th className="py-2 px-2 font-medium">Class</th>
                      <th className="py-2 px-2 font-medium text-right">Precision</th>
                      <th className="py-2 px-2 font-medium text-right">Recall</th>
                      <th className="py-2 px-2 font-medium text-right">F1</th>
                      <th className="py-2 px-2 font-medium text-right">Support</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CLASSES.map((c, i) => (
                      <tr key={c} className="border-b border-navy-800/50">
                        <td className="py-2 px-2 font-medium" style={{ color: CLASS_COLOR[i] }}>{c}</td>
                        <td className="py-2 px-2 text-right text-navy-100 tabular-nums">{metrics.precision[i].toFixed(3)}</td>
                        <td className="py-2 px-2 text-right text-navy-100 tabular-nums">{metrics.recall[i].toFixed(3)}</td>
                        <td className="py-2 px-2 text-right text-navy-100 tabular-nums">{metrics.f1[i].toFixed(3)}</td>
                        <td className="py-2 px-2 text-right text-navy-300 tabular-nums">{metrics.support[i]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ConfusionMatrix confusion={metrics.confusion} />
            </div>
          )}
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
        <ChartCard title="Feature Importance" subtitle="Relative contribution of each feature" actions={!importance.length ? undefined : <BarChart3 size={15} className="text-accent" />}>
          {!importance.length ? (
            <div className="h-full min-h-[240px] flex items-center justify-center text-navy-400 text-sm">Train the model to view feature importance.</div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={importance} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} horizontal={false} />
                <XAxis type="number" stroke={CHART.axis} fontSize={12} tickLine={false} axisLine={false} domain={[0, 1]} tickFormatter={(v) => `${(Number(v) * 100).toFixed(0)}%`} />
                <YAxis type="category" dataKey="feature" stroke={CHART.axis} fontSize={11} tickLine={false} axisLine={false} width={130} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(56,189,248,0.06)' }} formatter={(v) => [`${(Number(v ?? 0) * 100).toFixed(1)}%`, 'Importance']} />
                <Bar dataKey="importance" name="Importance" radius={[0, 6, 6, 0]} barSize={18}>
                  {importance.map((_, i) => <Cell key={i} fill={CHART.palette[i % CHART.palette.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Training Loss" subtitle="Cross-entropy loss per epoch">
          {!lossHist.length ? (
            <div className="h-full min-h-[240px] flex items-center justify-center text-navy-400 text-sm">Train the model to view the loss curve.</div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={lossHist} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
                <XAxis dataKey="epoch" stroke={CHART.axis} fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke={CHART.axis} fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [Number(v ?? 0).toFixed(4), 'Loss']} />
                <Line type="monotone" dataKey="loss" name="Loss" stroke={CHART.sky} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="rounded-xl bg-navy-850/60 border border-navy-700/50 p-4">
      <p className="text-xs text-navy-400 uppercase tracking-wider">{label}</p>
      <p className={`text-2xl font-bold mt-1 tabular-nums ${accent}`}>{value}</p>
    </div>
  );
}

function ConfusionMatrix({ confusion }: { confusion: number[][] }) {
  return (
    <div>
      <p className="text-xs text-navy-400 uppercase tracking-wider mb-2">Confusion Matrix</p>
      <div className="w-full rounded-xl bg-navy-850/60 border border-navy-700/50 p-3 overflow-x-auto scroll-area">
        <table className="text-xs w-full min-w-[260px]">
          <thead>
            <tr>
              <th className="p-2 text-navy-500 text-left">Actual \ Pred</th>
              {CLASSES.map((c, i) => (
                <th key={c} className="p-2 font-medium text-center" style={{ color: CLASS_COLOR[i] }}>{c.split(' ')[0]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {confusion.map((row, a) => (
              <tr key={a}>
                <td className="p-2 font-medium text-left" style={{ color: CLASS_COLOR[a] }}>{CLASSES[a].split(' ')[0]}</td>
                {row.map((v, p) => (
                  <td
                    key={p}
                    className="p-2 text-center tabular-nums rounded"
                    style={{
                      background: a === p ? `${CLASS_COLOR[a]}22` : 'transparent',
                      color: a === p ? CLASS_COLOR[a] : '#a8c0e6',
                    }}
                  >
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// rough distance estimate from airport index (same scheme as dataset generator)
function estimateDistance(src: string, dst: string): number {
  const s = AIRPORT_CODE_LIST.indexOf(src);
  const d = AIRPORT_CODE_LIST.indexOf(dst);
  if (s < 0 || d < 0) return 800;
  return 400 + ((s * 7 + d * 3) % 9) * 240;
}
