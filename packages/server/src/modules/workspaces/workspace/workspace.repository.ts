import { Injectable } from '@platform/hono'
import { WorkspaceType } from '@platform/types'
import { and, count, eq, isNull } from 'drizzle-orm'
import type { DbExecutor } from 'server/db'

import { workspaces } from './workspace.schema'

export interface WorkspaceRecord {
  id: string
  type: WorkspaceType
  name: string
  ownerId: number
  createdAt: string
}

export interface CreateWorkspaceInput {
  id: string
  type: WorkspaceType
  name: string
  ownerId: number
  createdAt: string
}

const workspaceColumns = {
  id: workspaces.id,
  type: workspaces.type,
  name: workspaces.name,
  ownerId: workspaces.ownerId,
  createdAt: workspaces.createdAt,
}

/** 工作空间元信息仓储（全局库），service 只看记录结构 */
@Injectable()
export class WorkspaceRepository {
  async create(db: DbExecutor, input: CreateWorkspaceInput): Promise<WorkspaceRecord> {
    const [row] = await db.insert(workspaces).values(input).returning(workspaceColumns)

    if (!row) {
      throw new Error('写入工作空间后未能读取记录')
    }

    return row as WorkspaceRecord
  }

  async findById(db: DbExecutor, id: string): Promise<WorkspaceRecord | undefined> {
    const [row] = await db
      .select(workspaceColumns)
      .from(workspaces)
      .where(and(eq(workspaces.id, id), isNull(workspaces.deletedAt)))
    return row as WorkspaceRecord | undefined
  }

  async findPersonalByOwner(db: DbExecutor, ownerId: number): Promise<WorkspaceRecord | undefined> {
    const [row] = await db
      .select(workspaceColumns)
      .from(workspaces)
      .where(
        and(eq(workspaces.ownerId, ownerId), eq(workspaces.type, WorkspaceType.Personal), isNull(workspaces.deletedAt))
      )
    return row as WorkspaceRecord | undefined
  }

  async listAll(db: DbExecutor): Promise<WorkspaceRecord[]> {
    const rows = await db.select(workspaceColumns).from(workspaces).where(isNull(workspaces.deletedAt))
    return rows as WorkspaceRecord[]
  }

  async listByType(db: DbExecutor, type: WorkspaceType): Promise<WorkspaceRecord[]> {
    const rows = await db
      .select(workspaceColumns)
      .from(workspaces)
      .where(and(eq(workspaces.type, type), isNull(workspaces.deletedAt)))
    return rows as WorkspaceRecord[]
  }

  async updateName(db: DbExecutor, id: string, name: string): Promise<WorkspaceRecord | undefined> {
    const [row] = await db
      .update(workspaces)
      .set({ name })
      .where(and(eq(workspaces.id, id), isNull(workspaces.deletedAt)))
      .returning(workspaceColumns)
    return row as WorkspaceRecord | undefined
  }

  async updateOwner(db: DbExecutor, id: string, ownerId: number): Promise<void> {
    await db
      .update(workspaces)
      .set({ ownerId })
      .where(and(eq(workspaces.id, id), isNull(workspaces.deletedAt)))
  }

  /** 标记删除工作空间，保留元信息与空间库数据 */
  async softDeleteById(db: DbExecutor, id: string, deletedAt: string): Promise<void> {
    await db
      .update(workspaces)
      .set({ deletedAt })
      .where(and(eq(workspaces.id, id), isNull(workspaces.deletedAt)))
  }

  async countByType(db: DbExecutor, type: WorkspaceType): Promise<number> {
    const [row] = await db
      .select({ total: count() })
      .from(workspaces)
      .where(and(eq(workspaces.type, type), isNull(workspaces.deletedAt)))
    return row?.total ?? 0
  }
}
