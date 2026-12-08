// URL da API desta cópia. O Vite troca import.meta.env pelos valores do ambiente
// com que o dev server foi iniciado; reiniciar o dev server aplica um valor novo.
export const API_URL: string = import.meta.env.VITE_API_URL || 'http://localhost:4000'
