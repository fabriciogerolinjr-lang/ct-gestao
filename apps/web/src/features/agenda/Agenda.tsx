import './agenda.css';

const weekdays = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira'];
const times = ['06:00', '07:00', '08:00', '09:00', '10:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'];

export default function Agenda({ onBack }: { onBack: () => void }) {
  return <main className="agenda-shell">
    <header className="agenda-header">
      <button className="agenda-back" onClick={onBack}>← Voltar</button>
      <p className="eyebrow">CT GESTÃO</p>
      <h1>Agenda</h1>
      <p className="agenda-subtitle">Horários de funcionamento das aulas</p>
    </header>
    <section className="agenda-summary">
      <div><strong>06h às 11h</strong><span>Período da manhã</span></div>
      <div><strong>15h às 21h</strong><span>Período da tarde e noite</span></div>
      <div><strong>11 horários</strong><span>De 60 minutos por dia</span></div>
    </section>
    <section className="agenda-day-list">
      {weekdays.map(day => <article className="agenda-day" key={day}>
        <h2>{day}</h2>
        <div className="agenda-slots">
          {times.map((time, index) => <div className="agenda-slot" key={time}>
            <strong>{time}</strong>
            <span>até {index === times.length - 1 ? '21:00' : index === 4 ? '11:00' : `${String(Number(time.slice(0,2))+1).padStart(2,'0')}:00`}</span>
            <small>Disponível</small>
          </div>)}
        </div>
      </article>)}
    </section>
    <p className="agenda-note">Intervalo sem aulas: das 11h às 15h. Cada horário representa uma aula de 1 hora.</p>
  </main>;
}
