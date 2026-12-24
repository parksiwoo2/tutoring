const exercises = [
  {
    label: '악기',
    title: '한 음을 네 박 동안',
    steps:
      '편한 음 하나를 고르고 네 박 동안 연주하세요. 세 번 반복하며 음의 시작과 끝을 들어 보세요.',
  },
  {
    label: '보컬',
    title: '편한 음에서 허밍하기',
    steps:
      '입을 가볍게 다물고 편안한 높이에서 네 박 동안 허밍하세요. 숨을 고른 뒤 두 번 더 반복하세요.',
  },
]

export default function App() {
  return (
    <main>
      <header>
        <p className="eyebrow">오늘의 워밍업</p>
        <h1>악기·보컬 연습실</h1>
      </header>
      <div className="exercises">
        {exercises.map(({ label, title, steps }) => (
          <article key={label}>
            <p className="label">{label}</p>
            <h2>{title}</h2>
            <p>{steps}</p>
          </article>
        ))}
      </div>
    </main>
  )
}
