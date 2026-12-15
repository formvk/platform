export interface UserRecord {
  id: number
  email: string
  passwordHash: string
  createdAt: string
}

export interface CreateUserInput {
  email: string
  passwordHash: string
  createdAt: string
}

export interface UserRepository {
  findById(id: number): Promise<UserRecord | undefined>
  findByEmail(email: string): Promise<UserRecord | undefined>
  create(input: CreateUserInput): Promise<UserRecord>
}
