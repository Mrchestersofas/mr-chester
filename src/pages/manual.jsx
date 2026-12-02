import Manual from '@/components/Manual'

/* 📖 Manual de fábrica (ERP). El mismo manual está en el Taller, pestaña 📖 Manual. */
export default function ManualPage() {
  return (
    <div className='p-4 max-w-2xl mx-auto'>
      <h1 className='text-xl font-medium mb-1'>Manual de fábrica</h1>
      <p className='text-sm text-gray-500 mb-4'>Cómo se corta y se arma cada sofá. Lo que tiene ❓ falta por documentar.</p>
      <Manual />
    </div>
  )
}
