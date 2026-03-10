"""
Run all steganalysis attacks on a stego image (e.g. when server receives upload).
Writes feasibility report: which attacks detected stego (feasible for an attacker).
Call from server: python run_attacks_on_stego.py <stego_path> --output attack_results --id <message_id>
"""
import os
import sys
import json
import argparse
from datetime import datetime

# Project root = directory containing this script
ROOT = os.path.dirname(os.path.abspath(__file__))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from attacks.attack_runner import run_attacks


def main():
    ap = argparse.ArgumentParser(description="Run steganalysis on stego image and write feasibility report")
    ap.add_argument("stego_image", help="Path to stego image (PNG)")
    ap.add_argument("--output", "-o", default="attack_results", help="Output directory for results")
    ap.add_argument("--id", dest="run_id", default=None, help="Message/run ID for report filename")
    args = ap.parse_args()

    stego_path = os.path.abspath(args.stego_image)
    if not os.path.isfile(stego_path):
        print(f"Error: stego image not found: {stego_path}", file=sys.stderr)
        sys.exit(1)

    run_id = args.run_id or datetime.now().strftime("%Y%m%d_%H%M%S")
    output_dir = os.path.abspath(args.output)
    os.makedirs(output_dir, exist_ok=True)

    try:
        out = run_attacks(
            stego_path,
            original_image=None,
            results_base_dir=output_dir,
            run_id=run_id,
        )
    except Exception as e:
        print(f"Error running attacks: {e}", file=sys.stderr)
        sys.exit(1)

    # Build feasibility: "feasible" = attack detected stego (threat to secrecy)
    all_results = out["spatial_results"] + out["transform_results"]
    attacks_list = []
    for r in all_results:
        name = r.get("attack_name", "Unknown")
        detected = r.get("stego_detected", False)
        attacks_list.append({
            "attack_name": name,
            "feasible": detected,
            "stego_detected": detected,
            "metric_value": r.get("metric_value"),
        })

    feasible_count = sum(1 for a in attacks_list if a["feasible"])
    summary = {
        "message_id": run_id,
        "stego_file": os.path.basename(stego_path),
        "timestamp": datetime.now().isoformat(),
        "feasible_count": feasible_count,
        "total_attacks": len(attacks_list),
        "attacks": attacks_list,
    }

    # Write JSON report (for API)
    report_json = os.path.join(output_dir, f"feasibility_{run_id}.json")
    with open(report_json, "w") as f:
        json.dump(summary, f, indent=2)
    print(f"Report JSON: {report_json}")

    # Write human-readable TXT
    report_txt = os.path.join(output_dir, f"feasibility_{run_id}.txt")
    with open(report_txt, "w") as f:
        f.write("Steganalysis Feasibility Report\n")
        f.write("=" * 50 + "\n")
        f.write(f"Message ID: {run_id}\n")
        f.write(f"Stego file: {summary['stego_file']}\n")
        f.write(f"Timestamp: {summary['timestamp']}\n")
        f.write(f"Summary: {feasible_count}/{len(attacks_list)} attacks detected stego (feasible for attacker)\n\n")
        f.write("Per-attack:\n")
        f.write("-" * 50 + "\n")
        for a in attacks_list:
            f.write(f"  {a['attack_name']}: Feasible = {'Yes' if a['feasible'] else 'No'}\n")
    print(f"Report TXT: {report_txt}")


if __name__ == "__main__":
    main()
