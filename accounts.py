import os, sqlite3, hashlib, secrets, re, asyncio
import json
import urllib.request
from pathlib import Path
from contextlib import closing

directory = Path(os.getenv("BRAWL_DATA", "/var/data" if os.getenv("RENDER") else Path.home()/".smash-brawl"))
gate = asyncio.Semaphore(2)

url=os.getenv("SUPABASE_URL","").rstrip("/")
api_key=os.getenv("SUPABASE_PUBLISHABLE_KEY","")
token=os.getenv("BRAWL_SERVER_TOKEN","")
cloud=bool(re.fullmatch(r"https://[a-z0-9-]+[.]supabase[.]co",url) and api_key and len(token)>=32)
writes=asyncio.Lock()


def rpc(action, **payload):
    request=urllib.request.Request(url+"/rest/v1/rpc/brawl",
        data=json.dumps(dict(action=action,payload=payload,token=token)).encode(),
        headers={"apikey":api_key,"Content-Type":"application/json"})
    with urllib.request.urlopen(request,timeout=8) as response:
        return json.load(response)


def available():
    if cloud:
        return True
    if url or api_key or token:
        return False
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
    CREATE TABLE IF NOT EXISTS meetings(player TEXT, other TEXT, games INTEGER, wins INTEGER, PRIMARY KEY(player,other));
    CREATE TABLE IF NOT EXISTS duels(killer TEXT, victim TEXT, n INTEGER, PRIMARY KEY(killer,victim));
    """)
    if "rating" not in {row[1] for row in db.execute("PRAGMA table_info(users)")}:
        db.execute("ALTER TABLE users ADD COLUMN rating INTEGER NOT NULL DEFAULT 0")
    return db

def login(label,password,create):
    if not isinstance(label,str) or not re.fullmatch(r"[\w-]{2,16}",label) or not isinstance(password,str) or not 8<=len(password)<=128:
        return None
    key=label.casefold()
    if create:
        salt=secrets.token_bytes(16)
        digest=hashlib.pbkdf2_hmac("sha256",password.encode(),salt,600000)
        if cloud:
            created=rpc("create",name=key,label=label,salt=salt.hex(),digest=digest.hex())
        else:
            with closing(database()) as db,db:
                created=db.execute("INSERT OR IGNORE INTO users(name,label,salt,digest) VALUES(?,?,?,?)",
                                   (key,label,salt,digest)).rowcount
        return (label,0) if created else None
    if cloud:
        row=rpc("lookup",name=key)
        if row:
            row=(row[0],bytes.fromhex(row[1]),bytes.fromhex(row[2]),row[3])
    else:
        with closing(database()) as db:
            row=db.execute("SELECT label,salt,digest,rating FROM users WHERE name=?",(key,)).fetchone()
    salt=row[1] if row else secrets.token_bytes(16)
    digest=hashlib.pbkdf2_hmac("sha256",password.encode(),salt,600000)
    if row and secrets.compare_digest(digest,row[2]):
        return row[0],row[3]


def record(scores,duels,teams=False):
    # Entries arrive in final placement order, including monster comebacks.
    pairs=[(a[0],b[0],int(i<j)) for i,a in enumerate(scores) for j,b in enumerate(scores) if i!=j and (not teams or a[1]!=b[1])]
    if cloud:
        return rpc("record",scores=scores,duels=duels,pairs=pairs)
    with closing(database()) as db,db:
        db.executemany("UPDATE users SET games=games+1,wins=wins+?,rating=rating+? WHERE name=?",
                       [(won,points,key) for key,won,points in scores])
        db.executemany("INSERT INTO meetings VALUES(?,?,1,?) ON CONFLICT(player,other) DO UPDATE SET games=games+1,wins=wins+excluded.wins",pairs)
        db.executemany("INSERT INTO duels VALUES(?,?,1) ON CONFLICT(killer,victim) DO UPDATE SET n=n+1",duels)
        return {key:db.execute("SELECT rating FROM users WHERE name=?",(key,)).fetchone()[0]
                for key,_,_ in scores}


def stats(name):
    if cloud:
        return rpc("stats",name=name)
    with closing(database()) as db:
        rows=db.execute("""SELECT label,games,wins,coalesce(k.total,0),coalesce(d.total,0),rating
          FROM users LEFT JOIN (SELECT killer,sum(n) total FROM duels GROUP BY killer) k ON name=k.killer
          LEFT JOIN (SELECT victim,sum(n) total FROM duels GROUP BY victim) d ON name=d.victim ORDER BY rating DESC,wins DESC,label""").fetchall()
        rivals=db.execute("""SELECT label,coalesce(m.games,0),coalesce(m.wins,0),coalesce(a.n,0),coalesce(b.n,0) FROM users
          LEFT JOIN meetings m ON m.player=? AND m.other=name
          LEFT JOIN duels a ON a.killer=? AND a.victim=name
          LEFT JOIN duels b ON b.victim=? AND b.killer=name WHERE m.games OR a.n OR b.n ORDER BY 2 DESC,1""",(name,name,name)).fetchall()
        return dict(t="stats",rows=rows[:100],personal=[r for r in rows if r[0].casefold()==name],rivals=rivals[:100])
