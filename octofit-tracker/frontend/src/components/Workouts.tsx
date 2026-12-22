import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type WorkoutSuggestion = { title: string; reason?: string };

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<WorkoutSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const email = encodeURIComponent('mona@example.com');
    getJson<{ suggestions: WorkoutSuggestion[] }>(`/api/workouts/suggestions/${email}`)
      .then((data) => setSuggestions(data.suggestions))
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : 'Unable to load workout suggestions'))
      .finally(() => setLoading(false));
  }, []);

  return <section>
    <h2>Workout suggestions</h2>
    {loading && <p role="status">Loading workout suggestions...</p>}
    {!loading && error && <p role="alert">Unable to load workout suggestions: {error}</p>}
    {!loading && !error && suggestions.length === 0 && <p>No workout suggestions found.</p>}
    {!loading && !error && suggestions.length > 0 && <ul className="list-group">
      {suggestions.map((suggestion, index) => <li className="list-group-item" key={`${suggestion.title}-${index}`}>
        <strong>{suggestion.title}</strong>{suggestion.reason ? ` - ${suggestion.reason}` : ''}
      </li>)}
    </ul>}
  </section>;
}
