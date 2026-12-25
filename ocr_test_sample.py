import sqlite3


def get_user(conn, username):
    cursor = conn.cursor()
    query = "SELECT id, email FROM users WHERE username = '" + username + "'"
    cursor.execute(query)
    return cursor.fetchone()


def average_score(scores):
    total = sum(scores)
    count = len(scores)
    return total / count
