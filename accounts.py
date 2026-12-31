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
# The new ladder has a placement game. Lifetime games and wins also drive
# account XP and survive a change of ladder.
GOLD_PLACEMENT=225
OPENING_GAMES=10

# Opening records for server-controlled captains. Only used on first creation.
# Display name, games, wins, kills, deaths, SR.
BOT_SEEDS=(
    ("Nyxwake",30,10,109,66,472),
    ("RookVale",27,9,92,59,441),
    ("Zephra",24,8,83,56,412),
    ("ThornFin",28,7,84,71,383),
    ("KairoX",21,6,62,47,357),
    ("MiraVex",18,5,58,50,335),
    ("Silverskye",23,5,63,61,311),
    ("JettAsh",16,3,44,41,284),
    ("Tidehex",13,2,34,37,258),
    ("VelaRune",10,1,24,29,227),
)


def placement_change(row,place,count,won,average_damage):
    """Signed regular SR for a completed match. Place is one-based."""
    if won:return 30
    if place>=count:return -10
    if place==count-1:
        # A positive K/D, assists or high player damage can cover the loss.
        score=2*row.get("frags",0)+row.get("assists",0)-row.get("deaths",0)
        if average_damage>0 and row.get("damage",0)>=average_damage:score+=3
        return -4+max(0,min(12,int(score)))
    # Second through the last safe place scale from +14 to +5.
    return 14-round(9*max(0,place-2)/max(1,count-4))


def opening_change(points):
    return int(points/2) if points<0 else round(points*1.2)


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
    CREATE TABLE IF NOT EXISTS bot_profiles(
        seed TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL REFERENCES users(name),
        initial_kills INTEGER NOT NULL, initial_deaths INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS friendships(
        first TEXT, second TEXT, sender TEXT NOT NULL, accepted INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(first,second), CHECK(first < second));
    CREATE INDEX IF NOT EXISTS friendships_second ON friendships(second);
    """)
    # Keep any pre-placement 'rating' column intact as a historical value.
    if "rank_sr" not in {row[1] for row in db.execute("PRAGMA table_info(users)")}:
        with db:
            db.execute("BEGIN IMMEDIATE")
            if "rank_sr" not in {row[1] for row in db.execute("PRAGMA table_info(users)")}:
                db.execute("ALTER TABLE users ADD COLUMN rank_sr INTEGER")
                db.execute("ALTER TABLE users ADD COLUMN rank_games INTEGER NOT NULL DEFAULT 0")
    return db


def bot_profiles(minimum=0):
    """Provision once per world. Never adopt a registered name or reset a score."""
    with closing(database()) as db,db:
        db.execute("BEGIN IMMEDIATE")
        existing={row[0] for row in db.execute("SELECT seed FROM bot_profiles")}
        # A busy world can need more than ten simultaneous opponents.
        # Reserve extra names only as needed. New captains play for placement.
        extra=max(0,minimum-len(BOT_SEEDS))
        names=("Koko","Fenris","Mango","Skadi","Oryn","Nox","Eira","Briar","Ren","Atlas")
        reserves=[(names[i%len(names)]+(str(1+i//len(names)) if i>=len(names) else ""),
                   0,0,0,0,None) for i in range(extra)]
        for seed,games,wins,kills,deaths,sr in (*BOT_SEEDS,*reserves):
            if seed in existing:continue
            label=seed
            suffix=1
            while not db.execute("""INSERT INTO users(name,label,games,wins,rank_games,rank_sr)
                    VALUES(?,?,?,?,?,?) ON CONFLICT(name) DO NOTHING""",
                    (label.casefold(),label,games,wins,games,sr)).rowcount:
                suffix+=1
                label=seed+str(suffix)
            db.execute("INSERT INTO bot_profiles VALUES(?,?,?,?)",(seed,label.casefold(),kills,deaths))
        return {key:dict(user=key,account=label,rating=rating)
                for key,label,rating in db.execute("""SELECT name,label,rank_sr
                    FROM bot_profiles JOIN users USING(name) WHERE digest IS NULL""")}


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
        return (label,None) if created else None
    if cloud:
        row=rpc("lookup",name=key)
        if row:
            row=(row[0],bytes.fromhex(row[1]),bytes.fromhex(row[2]),row[3])
    else:
        with closing(database()) as db:
            row=db.execute("""SELECT label,salt,digest,rank_sr FROM users
                              WHERE name=? AND digest IS NOT NULL""",(key,)).fetchone()
    salt=row[1] if row else secrets.token_bytes(16)
    digest=hashlib.pbkdf2_hmac("sha256",password.encode(),salt,600000)
    if row and secrets.compare_digest(digest,row[2]):
        return row[0],row[3]


def record(scores,duels,teams=False):
    # Entries arrive in final placement order, including monster comebacks.
    pairs=[(a[0],b[0],int(i<j)) for i,a in enumerate(scores) for j,b in enumerate(scores) if i!=j and (not teams or a[1]!=b[1])]
    changes=[(key,won,points,opening_change(points)) for key,won,points in scores]
    if cloud:
        return rpc("record",scores=changes,duels=duels,pairs=pairs,
                   placement=GOLD_PLACEMENT,opening=OPENING_GAMES)
    with closing(database()) as db,db:
        db.executemany("""UPDATE users SET games=games+1,wins=wins+?,rank_games=rank_games+1,
                      rank_sr=CASE WHEN rank_sr IS NULL THEN ?
                      ELSE MAX(0,rank_sr+CASE WHEN rank_games<? THEN ? ELSE ? END) END
                      WHERE name=?""",
                       [(won,GOLD_PLACEMENT,OPENING_GAMES,early,points,key) for key,won,points,early in changes])
        db.executemany("INSERT INTO meetings VALUES(?,?,1,?) ON CONFLICT(player,other) DO UPDATE SET games=games+1,wins=wins+excluded.wins",pairs)
        db.executemany("INSERT INTO duels VALUES(?,?,1) ON CONFLICT(killer,victim) DO UPDATE SET n=n+1",duels)
        return {key:db.execute("SELECT rank_sr,rank_games,games,wins FROM users WHERE name=?",(key,)).fetchone()
                for key,_,_ in scores}


def contacts(name, operation="list", label=""):
    """One unordered pair per friendship. Only its recipient may accept."""
    other=label.casefold()
    if cloud:
        return rpc("contacts",name=name,operation=operation,other=other)
    with closing(database()) as db,db:
        changed=False
        if operation in ("request","accept","remove") and other and name!=other:
            pair=sorted((name,other))
            if operation=="request":
                changed=db.execute("""INSERT OR IGNORE INTO friendships(first,second,sender)
                    SELECT ?,?,? FROM users WHERE name=? AND digest IS NOT NULL AND
                    (SELECT count(*) FROM friendships WHERE sender=? AND NOT accepted)<100""",
                    (*pair,name,other,name)).rowcount>0
            elif operation=="accept":
                changed=db.execute("""UPDATE friendships SET accepted=1
                    WHERE first=? AND second=? AND sender=? AND NOT accepted""",(*pair,other)).rowcount>0
            else:
                changed=db.execute("DELETE FROM friendships WHERE first=? AND second=?",pair).rowcount>0
        links=db.execute("""SELECT label,CASE WHEN accepted THEN 'friend'
            WHEN sender=? THEN 'sent' ELSE 'received' END
            FROM friendships JOIN users ON name=CASE WHEN first=? THEN second ELSE first END
            WHERE first=? OR second=? ORDER BY label""",(name,name,name,name)).fetchall()
        found=[]
        if operation=="search" and other:
            found=[r[0] for r in db.execute("""SELECT label FROM users
                WHERE name<>? AND digest IS NOT NULL AND instr(name,?)>0 ORDER BY name=? DESC,name LIMIT 10""",(name,other,other))]
        return dict(links=links,found=found,changed=changed)


def stats(name):
    if cloud:
        return rpc("stats",name=name)
    with closing(database()) as db:
        rows=db.execute("""SELECT label,games,wins,coalesce(k.total,0)+coalesce(initial_kills,0),
          coalesce(d.total,0)+coalesce(initial_deaths,0),rank_sr
          FROM users LEFT JOIN bot_profiles USING(name)
          LEFT JOIN (SELECT killer,sum(n) total FROM duels GROUP BY killer) k ON name=k.killer
          LEFT JOIN (SELECT victim,sum(n) total FROM duels GROUP BY victim) d ON name=d.victim ORDER BY rank_sr DESC,wins DESC,label""").fetchall()
        rivals=db.execute("""SELECT label,coalesce(m.games,0),coalesce(m.wins,0),coalesce(a.n,0),coalesce(b.n,0) FROM users
          LEFT JOIN meetings m ON m.player=? AND m.other=name
          LEFT JOIN duels a ON a.killer=? AND a.victim=name
          LEFT JOIN duels b ON b.victim=? AND b.killer=name WHERE m.games OR a.n OR b.n ORDER BY 2 DESC,1""",(name,name,name)).fetchall()
        return dict(t="stats",rows=rows[:100],personal=[r for r in rows if r[0].casefold()==name],rivals=rivals[:100])
