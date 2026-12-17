import { Hono } from 'hono'

import { Controller, Get, Module, createRoot } from '..'

@Controller('orphan')
export class OrphanController {
  @Get()
  ping() {
    return { ok: true }
  }
}

@Module({})
export class EmptyModule {}

test('未加入当前模块图的控制器不参与挂载校验，也不会被挂载', async () => {
  const app = new Hono()
  const root = createRoot(app, '/api')

  expect(() => root.mount(EmptyModule)).not.toThrow()

  const response = await app.request('/api/orphan')
  expect(response.status).toBe(404)
})
