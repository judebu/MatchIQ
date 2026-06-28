import argparse
import sys
from datetime import datetime
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[1]))

from app.db.session import Base, SessionLocal, engine
from app.services.importer import import_league_matches


def main() -> None:
    parser = argparse.ArgumentParser(description="Import football-data.co.uk historical match data.")
    parser.add_argument("--league", default="EPL", help="Internal league code, e.g. EPL")
    parser.add_argument("--from-season", type=int, default=2015, help="Season start year")
    parser.add_argument("--through-season", type=int, default=None, help="Season start year")
    args = parser.parse_args()

    current_year = datetime.utcnow().year
    current_season_start = current_year if datetime.utcnow().month >= 7 else current_year - 1
    through_season = args.through_season or current_season_start

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        result = import_league_matches(db, args.league, args.from_season, through_season)
        print(result)


if __name__ == "__main__":
    main()
