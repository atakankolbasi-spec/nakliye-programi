import { Outlet } from 'react-router-dom'
import { UstMenu } from './UstMenu'

export function Kabuk() {
  return (
    <>
      <UstMenu />
      <main className="wrap">
        <Outlet />
      </main>
    </>
  )
}
