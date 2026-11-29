import { getDb } from '../src/db'

const database = getDb()

// The database singleton must retain its schema for typed Drizzle queries.
void database.query.articles
void database.query.newsSources
