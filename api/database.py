from sqlalchemy.ext.asyncio import create_async_engine , AsyncSession, async_sessionmaker
from sqlalchemy.ext.declarative import declarative_base
from google.cloud.sql.connector import Connector,IPTypes

import os

connector = Connector()

def create_sql_engine():

  conn = connector.connect(
    os.getenv('CONNECTION_NAME'),
    driver="asyncpg",
    user=os.getenv('USER'),
    password = os.getenv('PASSWORD'),
    db = os.getenv('DB_NAME'),
    ip_type = IPTypes.PUBLIC
  )
  
  return conn

engine = create_async_engine(url=os.env('POSTGRES_URL'), creator=create_sql_engine)

SessionMaker = async_sessionmaker(autoflush=False, bind=engine, expire_on_commit=False, class_=AsyncSession)

Base = declarative_base()


async def  get_db():
  async with AsyncSession() as Session:
    try:
      yield Session
    finally:
      await Session.close()
