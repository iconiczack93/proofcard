import { useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { CriterionWeight, RubricCriterion } from '../types';
import { createCustomCriterion } from '../lib/rubrics';

interface RubricEditorProps {
  criteria: RubricCriterion[];
  onChange: (next: RubricCriterion[]) => void;
  onReset: () => void;
}

export function RubricEditor({ criteria, onChange, onReset }: RubricEditorProps) {
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [weight, setWeight] = useState<CriterionWeight>('must_have');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    const item = createCustomCriterion(label, description, weight);
    onChange([...criteria, item]);
    setLabel('');
    setDescription('');
  };

  const toggleWeight = (id: string) => {
    onChange(
      criteria.map((c) =>
        c.id === id
          ? { ...c, weight: c.weight === 'must_have' ? 'strong_signal' : 'must_have' }
          : c,
      ),
    );
  };

  const removeCriterion = (id: string) => {
    if (criteria.length <= 1) return;
    onChange(criteria.filter((c) => c.id !== id));
  };

  return (
    <div className="border-t border-zinc-200 bg-zinc-50/70 px-4 py-4 dark:border-zinc-800/90 dark:bg-zinc-950/60 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Rubric criteria ({criteria.length})
          </span>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            <RotateCcw className="h-3 w-3" />
            Reset to default
          </button>
        </div>

        <div className="divide-y divide-zinc-200/80 rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800/80 dark:border-zinc-800 dark:bg-[#111114]">
          {criteria.map((c) => (
            <div key={c.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{c.label}</span>
                  <button
                    type="button"
                    onClick={() => toggleWeight(c.id)}
                    title="Click to toggle priority"
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] transition ${
                      c.weight === 'must_have'
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'border border-zinc-200 text-zinc-500 dark:border-zinc-700 dark:text-zinc-400'
                    }`}
                  >
                    {c.weight === 'must_have' ? 'required' : 'bonus'}
                  </button>
                </div>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{c.description}</p>
              </div>
              <button
                type="button"
                onClick={() => removeCriterion(c.id)}
                disabled={criteria.length <= 1}
                aria-label={`Remove ${c.label}`}
                className="rounded p-1 text-zinc-400 transition hover:text-red-600 disabled:opacity-30 dark:hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAdd} className="mt-3 grid gap-2 sm:grid-cols-12">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Criterion name (e.g. Postgres & Queues)"
            className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-600 sm:col-span-4"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Keywords to look for (e.g. postgres, redis, kafka, migrations)"
            className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-600 sm:col-span-5"
          />
          <select
            value={weight}
            onChange={(e) => setWeight(e.target.value as CriterionWeight)}
            className="rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-100 sm:col-span-2"
          >
            <option value="must_have">Required</option>
            <option value="strong_signal">Bonus</option>
          </select>
          <button
            type="submit"
            disabled={!label.trim()}
            className="inline-flex items-center justify-center gap-1 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white sm:col-span-1"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </form>
      </div>
    </div>
  );
}
