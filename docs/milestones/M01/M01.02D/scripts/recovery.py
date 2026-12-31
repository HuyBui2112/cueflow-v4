"""Synthetic contract tests. No ASR engine or project database required."""
import sqlite3,tempfile
from pathlib import Path

def main():
    # Synthetic cue intervals in ms. Source identities must survive grouping.
    ocr=[('o1',0,600),('o2',600,1200),('o3',1800,2100),('o4',3000,4600)]
    asr=[('a1',100,1100),('a2',2300,2800),('a3',3000,3500),('a4',3750,4500)]
    links=[(i,j) for i,s,e in ocr for j,a,b in asr if min(e,b)>max(s,a)]
    assert links==[('o1','a1'),('o2','a1'),('o4','a3'),('o4','a4')]
    unpaired={k for k,*_ in ocr+asr}-{v for pair in links for v in pair}
    assert unpaired=={'o3','a2'}
    print('1:N, N:1 and two unpaired cues: PASS')
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/'mock.db'
        db=sqlite3.connect(path)
        db.executescript("""CREATE TABLE work(rev INTEGER, state TEXT);
        INSERT INTO work VALUES(1,'running');
        CREATE TABLE done(rev INTEGER, kind TEXT, part INTEGER, result TEXT,
        PRIMARY KEY(rev,kind,part));""")
        def save(rev,kind,part,result):
            with db:
                if db.execute("SELECT * FROM work").fetchone()!=(rev,'running'):
                    return False
                return db.execute("INSERT OR IGNORE INTO done VALUES(?,?,?,?)",
                                  (rev,kind,part,result)).rowcount==1
        assert save(1,'ocr',0,'first')
        db.execute("UPDATE work SET state='paused'")
        db.commit()
        assert not save(1,'asr',0,'late')
        db.close()
        db=sqlite3.connect(path)
        assert db.execute("SELECT * FROM work").fetchone()==(1,'paused')
        db.execute("UPDATE work SET state='running'")
        db.commit()
        assert not save(1,'ocr',0,'retry')
        assert save(1,'asr',0,'second')
        db.execute('UPDATE work SET rev=2')
        db.commit()
        assert not save(1,'ocr',1,'stale')
        assert save(2,'ocr',0,'new')
        assert db.execute('SELECT result FROM done ORDER BY rowid').fetchall()==[('first',),('second',),('new',)]
        db.close()
        print('pause, reopen, retry, stale revision and source separation: PASS')
if __name__=='__main__':
    if not __debug__: raise RuntimeError('Run without -O')
    main()
