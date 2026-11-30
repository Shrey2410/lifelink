#!/usr/bin/env python3
"""
LifeLink Database Helper
Interacts with /tmp/lifelink.db using SQLite3.
Provides initialization, querying, and mutation support for the backend.
"""

import sys
import os
import json
import sqlite3

DB_PATH = os.environ.get('LIFELINK_DB_PATH', '/tmp/lifelink.db')
SCHEMA_PATH = os.path.join(os.path.dirname(__file__), '../schema.sql')
SEEDS_PATH = os.path.join(os.path.dirname(__file__), '../seeds.sql')

def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    if os.path.exists(DB_PATH):
        try:
            os.remove(DB_PATH)
        except OSError:
            pass

    conn = sqlite3.connect(DB_PATH)
    with open(SCHEMA_PATH, 'r') as f:
        conn.executescript(f.read())
    with open(SEEDS_PATH, 'r') as f:
        conn.executescript(f.read())
    conn.commit()
    conn.close()
    return {"status": "ok", "message": "Database initialized successfully"}

def dump_all():
    if not os.path.exists(DB_PATH):
        init_db()
    conn = get_connection()
    c = conn.cursor()

    tables = ['Users', 'Donors', 'Hospitals', 'EmergencyRequests', 'EmergencyRequestAlerts', 'DonationHistory', 'BloodInventory', 'InventoryUsageHistory']
    data = {}
    for t in tables:
        rows = [dict(r) for r in c.execute(f"SELECT * FROM {t}").fetchall()]
        data[t] = rows

    conn.close()
    return data

def execute_query(sql, params=()):
    conn = get_connection()
    c = conn.cursor()
    c.execute(sql, params)
    lastrowid = c.lastrowid
    rowcount = c.rowcount
    rows = []
    if c.description:
        rows = [dict(r) for r in c.fetchall()]
    conn.commit()
    conn.close()
    return {"lastrowid": lastrowid, "rowcount": rowcount, "rows": rows}

if __name__ == '__main__':
    if len(sys.argv) > 1:
        cmd = sys.argv[1]
        if cmd == '--init':
            print(json.dumps(init_db()))
        elif cmd == '--dump':
            print(json.dumps(dump_all()))
        elif cmd == '--exec':
            payload = json.loads(sys.stdin.read())
            sql = payload.get('sql')
            params = payload.get('params', [])
            print(json.dumps(execute_query(sql, params)))
        else:
            print(json.dumps({"error": f"Unknown command: {cmd}"}))
    else:
        print(json.dumps(dump_all()))
