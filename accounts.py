import os, sqlite3, hashlib, secrets, re, asyncio
from pathlib import Path
from contextlib import closing

directory = Path(os.getenv("BRAWL_DATA", "/var/data" if os.getenv("RENDER") else Path.home()/".smash-brawl"))
gate = asyncio.Semaphore(2)

def available():
    if not os.getenv("RENDER"):
        return True
    # A plain directory inside Render's ephemeral filesystem is not persistent.
    if directory.is_mount() and directory!=Path("/"):
        return True
    mounts=Path("/proc/self/mountinfo")
    return mounts.exists() and any(line.split()[4]==str(directory) for line in mounts.read_text().splitlines())

def database():
    directory.mkdir(parents=True,exist_ok=True)
    db=sqlite3.connect(directory/"players.sqlite")
    db.executescript("""
    CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY, label TEXT, salt BLOB, digest BLOB,
        games INTEGER DEFAULT 0, wins INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS duels(killer TEXT, victim TEXT, n INTEGER, PRIMARY KEY(killer,victim));
    """)
    return db

def login(label,password,create):
    if not isinstance(label,str) or not re.fullmatch(r"[\w-]{2,16}",label) or not isinstance(password,str) or not 8<=len(password)<=128:
        return None
    key=label.casefold()
    with closing(database()) as db:
        row=db.execute("SELECT label,salt,digest FROM users WHERE name=?",(key,)).fetchone()
        salt=row[1] if row else secrets.token_bytes(16)
        digest=hashlib.pbkdf2_hmac("sha256",password.encode(),salt,600000)
        if create:
            with db:
                if db.execute("INSERT OR IGNORE INTO users(name,label,salt,digest) VALUES(?,?,?,?)",(key,label,salt,digest)).rowcount:
                    return label
        elif row and secrets.compare_digest(digest,row[2]):
            return row[0]

def record(players,winner,duels):
    with closing(database()) as db,db:
        db.executemany("UPDATE users SET games=games+1,wins=wins+? WHERE name=?",[(int(pid==winner),name) for pid,name in players.items()])
        db.executemany("INSERT INTO duels VALUES(?,?,1) ON CONFLICT(killer,victim) DO UPDATE SET n=n+1",duels)

def stats(name):
    with closing(database()) as db:
        rows=db.execute("""SELECT label,games,wins,coalesce(k.total,0),coalesce(d.total,0)
          FROM users LEFT JOIN (SELECT killer,sum(n) total FROM duels GROUP BY killer) k ON name=k.killer
          LEFT JOIN (SELECT victim,sum(n) total FROM duels GROUP BY victim) d ON name=d.victim""").fetchall()
        rivals=db.execute("""SELECT label,0,0,coalesce(a.n,0),coalesce(b.n,0) FROM users
          LEFT JOIN duels a ON a.killer=? AND a.victim=name
          LEFT JOIN duels b ON b.victim=? AND b.killer=name WHERE a.n OR b.n""",(name,name)).fetchall()
        return dict(t="stats",rows=rows,rivals=rivals)
