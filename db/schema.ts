import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const workspace = sqliteTable('workspace', { id: text('id').primaryKey(), data: text('data').notNull(), version: integer('version').notNull().default(0) });
export const credentials=sqliteTable('credentials',{userId:text('user_id').primaryKey(),staffId:text('staff_id').notNull().unique(),passwordHash:text('password_hash').notNull(),mustChange:integer('must_change').notNull().default(1)});
export const sessions=sqliteTable('sessions',{tokenHash:text('token_hash').primaryKey(),userId:text('user_id').notNull(),expires:integer('expires').notNull()});
export const loginAttempts=sqliteTable('login_attempts',{key:text('key').primaryKey(),attempts:integer('attempts').notNull().default(0),resetAt:integer('reset_at').notNull()});
