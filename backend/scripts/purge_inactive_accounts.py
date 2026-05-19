from __future__ import annotations

import asyncio
import json
import logging

from dotenv import load_dotenv

load_dotenv()

from services.account_cleanup import purge_inactive_accounts

logging.basicConfig(level=logging.INFO)


async def main() -> None:
    result = await purge_inactive_accounts()
    print(
        json.dumps(
            {
                "cutoff_iso": result.cutoff_iso,
                "inactive_months": result.inactive_months,
                "dry_run": result.dry_run,
                "candidates": result.candidates,
                "deleted": result.deleted,
                "failed": result.failed,
            },
            ensure_ascii=True,
        )
    )

    if result.failed:
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
