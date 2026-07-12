from sqlalchemy.ext.asyncio import AsyncSession
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware 
from sqlalchemy import text
from api.database import get_db, connector


@asynccontextmanager
async def lifecycle(app: FastAPI):
    yield
    connector.close()


app = FastAPI(lifespan=lifecycle)


app.add_middleware= CORSMiddleware(app=app,
    allow_origins=['http://localhost:3000'],
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=["*"],
)


@app.get('/healthcheck')
async def health_check(db: AsyncSession=Depends(get_db)):

    try:
        result = await db.execute(text("SELECT 1"))
        val = result.scalar()
        return {"status": "fine", "db" : val}
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"connection failed with error: {e}")

    