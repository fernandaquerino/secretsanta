import { NewEditionForm } from './NewEditionForm'

export function NoEvent() {
  return (
    <div className="card mx-auto max-w-xl p-6">
      <h1 className="font-display text-4xl text-natal">Bem-vinda(o) à Central de Comando!</h1>
      <p className="mt-2 text-lg">Ainda não existe nenhuma edição do QUERINOEL. Bora criar a primeira?</p>
      <NewEditionForm events={[]} />
    </div>
  )
}
