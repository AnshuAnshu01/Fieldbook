from pathlib import Path

env = Path(__file__).with_name(".env")
if not env.exists():
    env.write_text(env.with_name(".env.example").read_text())
print("Backend environment ready.")
