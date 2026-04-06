import { useState } from 'react'
import { useRoll } from '@/hooks/useRoll'

export default function DiceRoller() {
  const [label, setLabel] = useState('Generic Roll')
  const [target, setTarget] = useState<string>('')
  const { mutate, data, isPending, isError } = useRoll()

  const handleRoll = () => {
    mutate({
      label,
      target: target !== '' ? Number(target) : undefined,
    })
  }

  const successColor =
    data?.success === true
      ? '#4caf50'
      : data?.success === false
      ? '#f44336'
      : '#ccc'

  return (
    <div style={{ textAlign: 'center', fontFamily: 'sans-serif', padding: '2rem' }}>
      <h1>D100 Roller</h1>

      <div style={{ marginBottom: '1rem' }}>
        <label>
          Roll label:{' '}
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            style={{ marginLeft: '0.5rem' }}
          />
        </label>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <label>
          Target (optional):{' '}
          <input
            type="number"
            min={1}
            max={100}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="1–100"
            style={{ marginLeft: '0.5rem', width: '5rem' }}
          />
        </label>
      </div>

      <button onClick={handleRoll} disabled={isPending} style={{ padding: '0.5rem 2rem', fontSize: '1rem' }}>
        {isPending ? 'Rolling…' : 'Roll D100'}
      </button>

      {isError && <p style={{ color: 'red' }}>Roll failed — is the backend running?</p>}

      {data && (
        <div
          style={{
            marginTop: '2rem',
            padding: '1.5rem',
            border: `3px solid ${successColor}`,
            borderRadius: '8px',
            display: 'inline-block',
            minWidth: '200px',
          }}
        >
          <p style={{ fontSize: '0.9rem', color: '#888' }}>{data.label}</p>
          <p style={{ fontSize: '4rem', fontWeight: 'bold', margin: '0.25rem 0' }}>{data.roll}</p>
          {data.target !== null && (
            <p style={{ fontSize: '1rem' }}>
              Target: {data.target} —{' '}
              <strong style={{ color: successColor }}>
                {data.success ? 'SUCCESS' : 'FAILURE'}
              </strong>
            </p>
          )}
        </div>
      )}
    </div>
  )
}
