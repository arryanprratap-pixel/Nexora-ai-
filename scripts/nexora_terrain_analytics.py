"""
NEXORA AI — NumPy, Pandas, Linear Algebra, Calculus & Probability Pipeline

Core Math Modules:
  1. Linear Algebra:
     - Unit surface normal vectors via cross product & Euclidean norm (np.linalg.norm)
     - Covariance matrix (np.cov) & eigen decomposition (np.linalg.eigh) for dominant terrain ridge axis
     - Orthonormal basis matrix validation (determinant & dot products)
  2. Calculus:
     - First-order partial derivatives (dh/dx, dh/dz) via np.gradient
     - Second-order Laplacian curvature (d2h/dx2 + d2h/dz2) to separate ridges from basins
     - Gradient descent path (-grad h) simulating downhill runoff / natural roads
     - Numerical 2D volume integral using trapezoidal rule
  3. Probability & Statistics:
     - Gaussian PDF elevation preference & Softmax spawn probability distribution
     - Shannon entropy (bits) measuring spawn-distribution diversity
     - Bayesian posterior update for loot rarity given terrain slope & elevation evidence

Usage:
  pip install -r requirements.txt
  python3 scripts/nexora_terrain_analytics.py --seed 1337 --biome forest --grid 129
  python3 scripts/nexora_terrain_analytics.py --seed 1337 --biome forest --json
"""
from __future__ import annotations

import argparse
import json
import os
from typing import Any, Dict, List

import numpy as np
import pandas as pd


def _integrate_1d(y: np.ndarray, dx: float) -> np.ndarray:
    trap_fn = getattr(np, "trapezoid", None) or getattr(np, "trapz")
    return trap_fn(y, dx=dx, axis=-1)


def _hash2d(ix: np.ndarray, iz: np.ndarray, seed: int) -> np.ndarray:
    phase = float(seed % 997) * 19.37
    raw = np.sin(ix * 127.1 + iz * 311.7 + phase) * 43758.5453123
    return raw - np.floor(raw)


def _value_noise_2d(x: np.ndarray, z: np.ndarray, seed: int) -> np.ndarray:
    ix = np.floor(x)
    iz = np.floor(z)
    fx = x - ix
    fz = z - iz
    ux = fx * fx * (3.0 - 2.0 * fx)
    uz = fz * fz * (3.0 - 2.0 * fz)

    a = _hash2d(ix, iz, seed)
    b = _hash2d(ix + 1.0, iz, seed)
    c = _hash2d(ix, iz + 1.0, seed)
    d = _hash2d(ix + 1.0, iz + 1.0, seed)

    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz


def compute_linear_algebra_metrics(
    dx: np.ndarray,
    dz: np.ndarray,
    heights_m: np.ndarray,
    xv: np.ndarray,
    zv: np.ndarray,
) -> Dict[str, Any]:
    # Surface normals n = normalize((-dh/dx, 1, -dh/dz))
    normals = np.stack([-dx, np.ones_like(dx), -dz], axis=-1)
    norms = np.linalg.norm(normals, axis=-1, keepdims=True)
    unit_normals = normals / np.maximum(norms, 1e-8)
    mean_normal = np.mean(unit_normals.reshape(-1, 3), axis=0)
    mean_normal = mean_normal / max(float(np.linalg.norm(mean_normal)), 1e-8)

    # PCA via covariance matrix & symmetric eigen decomposition on high-elevation points
    high_mask = heights_m >= np.percentile(heights_m, 75)
    pts = np.stack([xv[high_mask], heights_m[high_mask], zv[high_mask]], axis=1)
    cov = np.cov(pts, rowvar=False)
    eigvals, eigvecs = np.linalg.eigh(cov)
    order = np.argsort(eigvals)[::-1]
    eigvals = eigvals[order]
    eigvecs = eigvecs[:, order]
    explained = eigvals / max(float(np.sum(eigvals)), 1e-8)

    # Build orthonormal camera/world frame using cross product & check det(R) = 1
    up = mean_normal
    ref = np.array([1.0, 0.0, 0.0]) if abs(up[0]) < 0.85 else np.array([0.0, 0.0, 1.0])
    right = np.cross(up, ref)
    right = right / max(float(np.linalg.norm(right)), 1e-8)
    forward = np.cross(right, up)
    basis = np.column_stack([right, up, forward])

    return {
        "meanNormalVector": [round(float(v), 4) for v in mean_normal],
        "dominantRidgeVector": [round(float(v), 4) for v in eigvecs[:, 0]],
        "pcaVarianceExplained": [round(float(v), 4) for v in explained],
        "basisDeterminant": round(float(np.linalg.det(basis)), 4),
    }


def compute_calculus_metrics(
    heights_m: np.ndarray,
    dx: np.ndarray,
    dz: np.ndarray,
    cell_spacing: float,
    world_size: float,
) -> Dict[str, Any]:
    # Second-order partial derivatives & Laplacian curvature (nabla^2 h)
    d2z_dz = np.gradient(dz, cell_spacing, axis=0)
    d2x_dx = np.gradient(dx, cell_spacing, axis=1)
    laplacian = d2x_dx + d2z_dz

    # 2D numerical integral for total terrain volume above y = 0
    row_integrals = _integrate_1d(heights_m, cell_spacing)
    volume_m3 = float(_integrate_1d(row_integrals, cell_spacing))

    # Gradient descent runoff path starting from highest peak
    peak_idx = np.unravel_index(int(np.argmax(heights_m)), heights_m.shape)
    rz, rx = float(peak_idx[0]), float(peak_idx[1])
    path: List[Dict[str, float]] = []
    lr = 0.85
    half = world_size * 0.5
    max_i = heights_m.shape[0] - 1
    for _ in range(8):
        iz = int(np.clip(round(rz), 0, max_i))
        ix = int(np.clip(round(rx), 0, max_i))
        path.append(
            {
                "x": round(-half + ix * cell_spacing, 2),
                "y": round(float(heights_m[iz, ix]), 2),
                "z": round(-half + iz * cell_spacing, 2),
            }
        )
        grad_x = float(dx[iz, ix])
        grad_z = float(dz[iz, ix])
        g_norm = float(np.hypot(grad_x, grad_z))
        if g_norm < 1e-3:
            break
        rx = float(np.clip(rx - 1.5 * (grad_x / g_norm), 0, max_i))
        rz = float(np.clip(rz - 1.5 * (grad_z / g_norm), 0, max_i))

    return {
        "meanCurvatureLaplacian": round(float(np.mean(laplacian)), 5),
        "minBasinLaplacian": round(float(np.min(laplacian)), 4),
        "maxRidgeLaplacian": round(float(np.max(laplacian)), 4),
        "terrainVolumeIntegralM3": round(volume_m3, 1),
        "gradientDescentPath": path,
    }


def compute_probability_metrics(
    heights_m: np.ndarray,
    slope_deg: np.ndarray,
    biome: str,
) -> Dict[str, Any]:
    # Gaussian PDF weighting around ideal mid-elevation band
    mu = float(np.mean(heights_m))
    sigma = max(float(np.std(heights_m)), 0.5)
    gauss_weights = np.exp(-0.5 * ((heights_m - mu) / sigma) ** 2) / (sigma * np.sqrt(2.0 * np.pi))

    # Slope-conditioned desirability logits -> numerically stable Softmax
    walk_bonus = np.where(slope_deg < 32.0, 1.0, -3.5)
    logits = (gauss_weights * 4.0 + walk_bonus).ravel()
    shifted = logits - np.max(logits)
    probs = np.exp(shifted)
    probs = probs / np.sum(probs)

    # Shannon entropy H(p) = -sum(p * log2(p))
    nonzero = probs[probs > 1e-12]
    entropy_bits = float(-np.sum(nonzero * np.log2(nonzero)))

    # Bayesian posterior update for loot rarity given terrain difficulty evidence
    priors = np.array([0.62, 0.28, 0.10], dtype=np.float64)  # common, rare, mythic
    high_ratio = float(np.mean(heights_m > np.percentile(heights_m, 70)))
    steep_ratio = float(np.mean(slope_deg > 18.0))
    evidence = np.array(
        [
            max(0.1, 1.0 - 0.55 * steep_ratio),
            max(0.1, 0.45 + 0.65 * high_ratio),
            max(0.05, 0.20 + 1.25 * (high_ratio * steep_ratio + 0.12)),
        ],
        dtype=np.float64,
    )
    if biome in ("space", "colosseum", "snow_peak"):
        evidence[2] *= 1.3
    posterior = (priors * evidence) / np.sum(priors * evidence)

    # Softmax over spawn tier weights
    tier_logits = np.array([1.2, 0.35, -0.85]) + np.array([0.0, high_ratio * 0.6, steep_ratio * 0.9])
    t_exp = np.exp(tier_logits - np.max(tier_logits))
    tier_softmax = t_exp / np.sum(t_exp)

    return {
        "elevationMeanMu": round(mu, 3),
        "elevationStdSigma": round(sigma, 3),
        "shannonEntropyBits": round(entropy_bits, 3),
        "softmaxSpawnTiers": {
            "standard": round(float(tier_softmax[0]), 4),
            "veteran": round(float(tier_softmax[1]), 4),
            "boss": round(float(tier_softmax[2]), 4),
        },
        "bayesianLootPosterior": {
            "common": round(float(posterior[0]), 4),
            "rare": round(float(posterior[1]), 4),
            "mythic": round(float(posterior[2]), 4),
        },
    }


def generate_heightmap(
    grid_size: int = 129,
    world_size: float = 160.0,
    max_height: float = 14.0,
    seed: int = 1337,
) -> Dict[str, Any]:
    coords = np.linspace(-world_size * 0.5, world_size * 0.5, grid_size, dtype=np.float64)
    xv, zv = np.meshgrid(coords, coords)
    dist = np.hypot(xv, zv)

    t = np.clip((dist - 14.0) / 22.0, 0.0, 1.0)
    center_mask = t * t * (3.0 - 2.0 * t)

    n1 = _value_noise_2d(xv * 0.025, zv * 0.025, seed) - 0.5
    n2 = (_value_noise_2d(xv * 0.06, zv * 0.06, seed + 17) - 0.5) * 0.45
    n3 = (_value_noise_2d(xv * 0.13, zv * 0.13, seed + 43) - 0.5) * 0.2
    combined = np.clip((n1 + n2 + n3 + 0.85) / 1.7, 0.0, 1.0)

    outer_ridge = np.clip((dist - 62.0) / 56.0, 0.0, 1.0) ** 2 * 0.45
    height_norm = np.clip(combined * center_mask + outer_ridge, 0.0, 1.0)
    heights_m = height_norm * max_height

    cell_spacing = world_size / max(1, grid_size - 1)
    dz, dx = np.gradient(heights_m, cell_spacing)
    slope_deg = np.degrees(np.arctan(np.hypot(dx, dz)))

    return {
        "xv": xv,
        "zv": zv,
        "dx": dx,
        "dz": dz,
        "heights_m": heights_m,
        "height_norm": height_norm,
        "slope_deg": slope_deg,
        "cell_spacing": cell_spacing,
    }


def build_spawn_dataframe(
    terrain: Dict[str, Any],
    seed: int = 1337,
    biome: str = "forest",
    enemy_count: int = 6,
    landmark_count: int = 12,
    prop_count: int = 24,
) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    xv = terrain["xv"]
    zv = terrain["zv"]
    heights_m = terrain["heights_m"]
    slope_deg = terrain["slope_deg"]

    df_grid = pd.DataFrame(
        {
            "x": xv.ravel(),
            "z": zv.ravel(),
            "y": heights_m.ravel(),
            "slope_deg": slope_deg.ravel(),
        }
    )
    df_grid["dist_origin"] = np.hypot(df_grid["x"], df_grid["z"])
    walkable = df_grid[(df_grid["slope_deg"] < 32.0) & (df_grid["dist_origin"] >= 14.0)].copy()
    if walkable.empty:
        walkable = df_grid.copy()

    # Probability-weighted sampling using Gaussian elevation affinity
    mu = float(walkable["y"].mean())
    sigma = max(float(walkable["y"].std()), 0.5)
    raw_w = np.exp(-0.5 * ((walkable["y"].to_numpy() - mu) / sigma) ** 2)
    walkable["spawn_prob"] = raw_w / np.sum(raw_w)

    rows: List[Dict[str, Any]] = [
        {
            "id": "hero_spawn",
            "role": "hero",
            "slot": "hero",
            "biome": biome,
            "x": 0.0,
            "y": round(float(heights_m[heights_m.shape[0] // 2, heights_m.shape[1] // 2]), 3),
            "z": 0.0,
            "slope_deg": 0.0,
            "spawn_prob": 1.0,
            "scale": 1.0,
        }
    ]

    def sample_points(role: str, slot: str, count: int, min_r: float, max_r: float, scale_lo: float, scale_hi: float) -> None:
        pool = walkable[(walkable["dist_origin"] >= min_r) & (walkable["dist_origin"] <= max_r)]
        if pool.empty:
            pool = walkable
        p = pool["spawn_prob"].to_numpy()
        p = p / np.sum(p)
        take = min(count, len(pool))
        indices = rng.choice(pool.index.to_numpy(), size=take, replace=False, p=p)
        chosen = pool.loc[indices]
        for idx, rec in enumerate(chosen.itertuples(index=False)):
            rows.append(
                {
                    "id": f"{role}_{idx + 1}",
                    "role": role,
                    "slot": slot,
                    "biome": biome,
                    "x": round(float(rec.x), 3),
                    "y": round(float(rec.y), 3),
                    "z": round(float(rec.z), 3),
                    "slope_deg": round(float(rec.slope_deg), 2),
                    "spawn_prob": round(float(rec.spawn_prob), 6),
                    "scale": round(float(rng.uniform(scale_lo, scale_hi)), 3),
                }
            )

    sample_points("enemy", "enemy", enemy_count, 16.0, 48.0, 0.95, 1.15)
    sample_points("landmark", "landmark", landmark_count, 24.0, 62.0, 1.8, 2.8)
    sample_points("prop", "prop", prop_count, 14.0, 66.0, 0.8, 1.55)

    return pd.DataFrame(rows)


def build_analytics_report(
    seed: int = 1337,
    biome: str = "forest",
    grid_size: int = 65,
    world_size: float = 160.0,
    max_height: float = 14.0,
    enemy_count: int = 6,
    manifest_path: str | None = None,
) -> Dict[str, Any]:
    terrain = generate_heightmap(
        grid_size=grid_size,
        world_size=world_size,
        max_height=max_height,
        seed=seed,
    )
    spawns_df = build_spawn_dataframe(
        terrain,
        seed=seed,
        biome=biome,
        enemy_count=enemy_count,
    )

    heights_flat = terrain["heights_m"].ravel()
    slopes_flat = terrain["slope_deg"].ravel()

    slope_zones = pd.cut(
        pd.Series(slopes_flat),
        bins=[-0.1, 10.0, 22.0, 32.0, 90.0],
        labels=["flat", "gentle", "steep", "cliff"],
    ).value_counts(sort=False)

    manifest_rows: List[Dict[str, Any]] = []
    if manifest_path and os.path.exists(manifest_path):
        with open(manifest_path, "r", encoding="utf-8") as fh:
            manifest_data = json.load(fh)
        assets_df = pd.DataFrame(manifest_data.get("assets", []))
        if not assets_df.empty:
            keep_cols = [c for c in ["slot", "role", "query", "scaleFactor", "preferredFormat"] if c in assets_df.columns]
            manifest_rows = assets_df[keep_cols].to_dict(orient="records")

    role_summary = (
        spawns_df.groupby("role", as_index=False)
        .agg(count=("id", "count"), mean_elevation=("y", "mean"), max_slope=("slope_deg", "max"))
        .round(2)
        .to_dict(orient="records")
    )

    linalg_metrics = compute_linear_algebra_metrics(
        terrain["dx"], terrain["dz"], terrain["heights_m"], terrain["xv"], terrain["zv"]
    )
    calc_metrics = compute_calculus_metrics(
        terrain["heights_m"], terrain["dx"], terrain["dz"], terrain["cell_spacing"], world_size
    )
    prob_metrics = compute_probability_metrics(
        terrain["heights_m"], terrain["slope_deg"], biome
    )

    return {
        "engine": "python_numpy_pandas",
        "numpyVersion": np.__version__,
        "pandasVersion": pd.__version__,
        "seed": seed,
        "biome": biome,
        "gridSize": grid_size,
        "worldSize": world_size,
        "elevationStats": {
            "min": round(float(np.min(heights_flat)), 3),
            "mean": round(float(np.mean(heights_flat)), 3),
            "p90": round(float(np.percentile(heights_flat, 90)), 3),
            "max": round(float(np.max(heights_flat)), 3),
        },
        "slopeStats": {
            "meanDeg": round(float(np.mean(slopes_flat)), 2),
            "maxDeg": round(float(np.max(slopes_flat)), 2),
            "walkablePercent": round(float(np.mean(slopes_flat < 32.0) * 100.0), 2),
        },
        "slopeZones": {str(k): int(v) for k, v in slope_zones.items()},
        "linearAlgebra": linalg_metrics,
        "calculus": calc_metrics,
        "probability": prob_metrics,
        "roleSummary": role_summary,
        "spawnCount": int(len(spawns_df)),
        "spawnsPreview": spawns_df.head(12).to_dict(orient="records"),
        "manifestAssets": manifest_rows,
        "_terrain": terrain,
        "_spawns_df": spawns_df,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="NEXORA NumPy, Pandas, Linear Algebra, Calculus & Probability Pipeline")
    parser.add_argument("--seed", type=int, default=1337)
    parser.add_argument("--biome", type=str, default="forest")
    parser.add_argument("--grid", type=int, default=129)
    parser.add_argument("--world-size", type=float, default=160.0)
    parser.add_argument("--max-height", type=float, default=14.0)
    parser.add_argument("--enemies", type=int, default=6)
    parser.add_argument("--manifest", type=str, default="Assets_Manifest.json")
    parser.add_argument("--out-dir", type=str, default=".")
    parser.add_argument("--json", action="store_true", help="Print JSON summary to stdout")
    args = parser.parse_args()

    report = build_analytics_report(
        seed=args.seed,
        biome=args.biome,
        grid_size=max(17, min(513, args.grid)),
        world_size=max(40.0, min(2000.0, args.world_size)),
        max_height=max(2.0, min(200.0, args.max_height)),
        enemy_count=max(1, min(64, args.enemies)),
        manifest_path=args.manifest,
    )

    terrain = report.pop("_terrain")
    spawns_df: pd.DataFrame = report.pop("_spawns_df")

    if args.json:
        print(json.dumps(report))
        return

    os.makedirs(args.out_dir, exist_ok=True)
    raw_path = os.path.join(args.out_dir, "nexora_heightmap_16bit.raw")
    csv_path = os.path.join(args.out_dir, "world_spawn_table.csv")
    json_path = os.path.join(args.out_dir, "terrain_report.json")

    height_u16 = np.clip(terrain["height_norm"] * 65535.0, 0, 65535).astype(np.uint16)
    height_u16.tofile(raw_path)
    spawns_df.to_csv(csv_path, index=False)
    with open(json_path, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2)

    print(
        f"[NEXORA Math Pipeline] Saved {raw_path}, {csv_path} ({len(spawns_df)} rows), "
        f"{json_path} (entropy={report['probability']['shannonEntropyBits']} bits, "
        f"volume={report['calculus']['terrainVolumeIntegralM3']} m^3)"
    )


if __name__ == "__main__":
    main()
