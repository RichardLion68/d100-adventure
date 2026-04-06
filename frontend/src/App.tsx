import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import DiceRoller from '@/components/DiceRoller'

const queryClient = new QueryClient()

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <DiceRoller />
    </QueryClientProvider>
  )
}

export default App
