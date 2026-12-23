export interface PythonRunResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  pythonVersion: string;
  numpyVersion: string;
  pandasVersion: string;
  durationMs: number;
}

interface PyodideInstance {
  loadPackage: (packages: string[]) => Promise<void>;
  runPythonAsync: (code: string) => Promise<unknown>;
  globals: {
    set: (key: string, value: unknown) => void;
    delete: (key: string) => void;
  };
}

declare global {
  interface Window {
    loadPyodide?: (config: { indexURL: string }) => Promise<PyodideInstance>;
  }
}

const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/';
const PYODIDE_SCRIPT_URL = `${PYODIDE_INDEX_URL}pyodide.js`;

let scriptLoadPromise: Promise<void> | null = null;
let pyodideReadyPromise: Promise<PyodideInstance> | null = null;
let cachedVersions = { python: '', numpy: '', pandas: '' };

export const PYTHON_NUMPY_PANDAS_STARTER = `import numpy as np
import pandas as pd

# Linear Algebra: 2x2 transformation matrix & eigenvalues
A = np.array([[4.0, 1.0],
              [2.0, 3.0]])
eigvals, eigvecs = np.linalg.eig(A)
print("Matrix A:\\n", A)
print("Eigenvalues:", np.round(eigvals, 4))

# Calculus: derivative (gradient) & integral (trapezoid) of sin(x) on [0, pi]
x = np.linspace(0, np.pi, 500)
y = np.sin(x)
dy_dx = np.gradient(y, x)
trap_fn = getattr(np, "trapezoid", None) or getattr(np, "trapz")
area = trap_fn(y, x)
print(f"Integral of sin(x) on [0, pi] = {area:.6f} (exact: 2.0)")
print(f"d/dx sin(0) ≈ {dy_dx[0]:.6f} (exact: 1.0)")

# Probability + Pandas DataFrame
rng = np.random.default_rng(42)
df = pd.DataFrame({
    "zone": np.repeat(["flat", "gentle", "steep"], 40),
    "elevation_m": np.concatenate([
        rng.normal(3.2, 0.8, 40),
        rng.normal(7.5, 1.4, 40),
        rng.normal(12.1, 2.0, 40),
    ]),
    "loot_score": rng.uniform(0.1, 1.0, 120),
})
summary = df.groupby("zone", as_index=False).agg(
    count=("elevation_m", "count"),
    mean_elev=("elevation_m", "mean"),
    std_elev=("elevation_m", "std"),
    avg_loot=("loot_score", "mean"),
).round(3)
print("\\nPandas Summary by Zone:")
print(summary.to_string(index=False))
`;

export function looksLikePythonCode(source: string): boolean {
  const s = source.trim();
  if (!s) return false;
  if (/<!doctype\s+html|<html\b|<script\b|<div\b/i.test(s)) return false;
  return (
    /(?:^|\n)\s*(?:import\s+(?:numpy|pandas|math|json|random|scipy|sys)|from\s+(?:numpy|pandas|math|typing|collections)\s+import)\b/.test(
      s
    ) ||
    /(?:^|\n)\s*def\s+\w+\s*\([^)]*\)\s*:/.test(s) ||
    /\b(?:np\.array|np\.linspace|np\.linalg|pd\.DataFrame|pd\.Series|pd\.read_csv)\s*\(/.test(s) ||
    /(?:^|\n)\s*print\s*\(/.test(s)
  );
}

export function extractRunnablePythonCode(source: string): string {
  const trimmed = source.trim();
  if (!trimmed) return '';
  const pyFence = trimmed.match(/```(?:python|py)\s*\n([\s\S]*?)```/i);
  if (pyFence?.[1]?.trim()) {
    return pyFence[1].trim();
  }
  return trimmed;
}

function loadPyodideScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Python runtime requires a browser environment.'));
  }
  if (window.loadPyodide) return Promise.resolve();
  if (scriptLoadPromise) return scriptLoadPromise;

  scriptLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${PYODIDE_SCRIPT_URL}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          scriptLoadPromise = null;
          reject(new Error('Failed to load Python (Pyodide) runtime from CDN.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = PYODIDE_SCRIPT_URL;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoadPromise = null;
      reject(new Error('Failed to load Python (Pyodide) runtime from CDN.'));
    };
    document.head.appendChild(script);
  });

  return scriptLoadPromise;
}

async function ensurePyodideReady(onStatus?: (status: string) => void): Promise<PyodideInstance> {
  if (pyodideReadyPromise) return pyodideReadyPromise;

  pyodideReadyPromise = (async () => {
    onStatus?.('Loading Python 3.12 runtime...');
    await loadPyodideScript();
    if (!window.loadPyodide) {
      throw new Error('Pyodide failed to initialize.');
    }

    const py = await window.loadPyodide({ indexURL: PYODIDE_INDEX_URL });
    onStatus?.('Loading NumPy & Pandas packages...');
    await py.loadPackage(['numpy', 'pandas']);

    const versionJson = await py.runPythonAsync(`
import json, sys, numpy as np, pandas as pd
json.dumps({
    "python": sys.version.split(" ")[0],
    "numpy": np.__version__,
    "pandas": pd.__version__,
})
`);
    try {
      cachedVersions = JSON.parse(String(versionJson));
    } catch {
      cachedVersions = { python: '3.12', numpy: 'loaded', pandas: 'loaded' };
    }
    return py;
  })().catch((err) => {
    pyodideReadyPromise = null;
    throw err;
  });

  return pyodideReadyPromise;
}

export async function runPythonWithNumpyPandas(
  code: string,
  onStatus?: (status: string) => void
): Promise<PythonRunResult> {
  const startedAt = performance.now();
  const cleanCode = extractRunnablePythonCode(code);
  if (!cleanCode) {
    return {
      ok: false,
      stdout: '',
      stderr: 'No Python code provided.',
      pythonVersion: cachedVersions.python,
      numpyVersion: cachedVersions.numpy,
      pandasVersion: cachedVersions.pandas,
      durationMs: 0,
    };
  }

  try {
    const py = await ensurePyodideReady(onStatus);
    onStatus?.('Running Python script...');

    py.globals.set('__nexora_user_code__', cleanCode);
    const rawJson = await py.runPythonAsync(`
import contextlib, io, json, traceback

_stdout_buf = io.StringIO()
_stderr_buf = io.StringIO()
_ok = True
_ns = {"__name__": "__main__"}

with contextlib.redirect_stdout(_stdout_buf), contextlib.redirect_stderr(_stderr_buf):
    try:
        exec(compile(__nexora_user_code__, "<nexora_python>", "exec"), _ns)
    except Exception:
        _ok = False
        traceback.print_exc(file=_stderr_buf)

json.dumps({
    "ok": _ok,
    "stdout": _stdout_buf.getvalue(),
    "stderr": _stderr_buf.getvalue(),
})
`);
    py.globals.delete('__nexora_user_code__');

    const parsed = JSON.parse(String(rawJson)) as {
      ok: boolean;
      stdout: string;
      stderr: string;
    };

    return {
      ok: parsed.ok,
      stdout: parsed.stdout,
      stderr: parsed.stderr,
      pythonVersion: cachedVersions.python,
      numpyVersion: cachedVersions.numpy,
      pandasVersion: cachedVersions.pandas,
      durationMs: Math.round(performance.now() - startedAt),
    };
  } catch (err) {
    return {
      ok: false,
      stdout: '',
      stderr: err instanceof Error ? err.message : 'Python execution failed.',
      pythonVersion: cachedVersions.python,
      numpyVersion: cachedVersions.numpy,
      pandasVersion: cachedVersions.pandas,
      durationMs: Math.round(performance.now() - startedAt),
    };
  } finally {
    onStatus?.('');
  }
}
