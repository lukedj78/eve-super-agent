import type { BlockMeta } from '../types'
import { LoginForm } from './login-form'

const meta: BlockMeta = {
  id: 'login-01',
  title: 'Login 01',
  description: 'A simple login form in a card.',
  category: 'login',
  height: 640,
}

function Block() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6">
      <div className="flex w-full max-w-[24rem] flex-col gap-6">
        <LoginForm />
      </div>
    </div>
  )
}

export { Block, meta }
