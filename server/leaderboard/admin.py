"""List leaderboard entries and manage player visibility."""

import argparse
import re
import time
from contextlib import closing

if __package__:
    from .lb_server import PAINTINGS, ApiError, Leaderboard, beijing_day, board_key, database_path, parse_day
else:
    from lb_server import PAINTINGS, ApiError, Leaderboard, beijing_day, board_key, database_path, parse_day


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    listing = commands.add_parser("list", help="show a leaderboard")
    listing.add_argument("board", choices=("paint", "daily", *PAINTINGS))
    listing.add_argument("period", nargs="?", help="week or all for paintings, YYYYMMDD for daily")
    for command in ("ban", "unban"):
        commands.add_parser(command).add_argument("player_id")
    args = parser.parse_args(argv)

    if args.command == "list":
        day = beijing_day(time.time())
        if args.board == "daily":
            if args.period is not None:
                if not re.fullmatch(r"[0-9]{8}", args.period):
                    parser.error("daily period must be YYYYMMDD")
                try:
                    day = parse_day(int(args.period))
                except ApiError as error:
                    parser.error(error.why)
            keys = [board_key("daily", "", "", day)]
        else:
            period = args.period or "all"
            if period not in ("week", "all"):
                parser.error("paint period must be week or all")
            paintings = PAINTINGS if args.board == "paint" else (args.board,)
            keys = [board_key("paint", painting, period, day) for painting in paintings]
        with closing(Leaderboard(database_path())) as leaderboard:
            for key in keys:
                print(*key)
                print("rank\tplayer_id\tname\ttag\tms")
                for row in leaderboard.rows(key, -1):
                    a, b = row["name"]
                    print(f"{row['rank']}\t{row['player_id']}\t{a},{b}\t{row['tag']}\t{row['ms']}")
        return

    if not re.fullmatch(r"[0-9a-f]{8}", args.player_id):
        parser.error("invalid player_id")
    with closing(Leaderboard(database_path())) as leaderboard:
        if not leaderboard.set_banned(args.player_id, args.command == "ban"):
            parser.exit(1, "unknown player_id\n")
    print(args.player_id, "hidden" if args.command == "ban" else "visible")


if __name__ == "__main__":
    main()
