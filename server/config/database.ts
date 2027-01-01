import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';
dotenv.config({quiet:true});
const url=process.env.DATABASE_URL || 'sqlite:./alternate-reviewer.sqlite';
if(!url.startsWith('sqlite:')||!url.slice(7))throw new Error('Explicit local SQLite reviewer database required');
export const sequelize=new Sequelize({dialect:'sqlite',storage:url.slice(7),logging:false});
