import SharedList from '../components/SharedList'

export default function Home() {
  return (
    <div>
      <h1 className="text-xl font-semibold mb-4 text-gray-100">Shared watchlist</h1>
      <SharedList />
    </div>
  )
}
