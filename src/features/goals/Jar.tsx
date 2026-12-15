import { useId, type CSSProperties } from 'react'
import type { Goal, Checkin, Milestone } from '../../data/model'
import { progress } from '../../lib/goals'
import { pile, surfaceY } from '../../lib/coins'
import { useDrops } from './Deposits'

const glass =
  'M34 35H114C114 47 128 43 128 61V146Q128 164 110 164H38Q20 164 20 146V61C20 43 34 47 34 35Z'

export function Jar({
  goal,
  rows,
  milestones,
  small = false,
  compact = false,
}: {
  goal: Goal
  rows: Checkin[]
  milestones: Milestone[]
  small?: boolean
  compact?: boolean
}) {
  const id = useId()
  const url = (name: string) => 'url(#' + id + name + ')'
  const ratio = Math.min(1, progress(goal, rows).ratio)
  const coins = pile(ratio)
  const full = goal.status === 'completed'
  const drop = useDrops().get(goal.id)
  const marks = compact
    ? []
    : milestones.filter((m) => m.goal_id === goal.id && !m.deleted_at)
  const coin = '#' + id + 'coin'
  return (
    <svg
      className={'goal-jar ' + (small ? 'small' : '')}
      viewBox={marks.length ? '0 0 182 178' : '-17 0 182 178'}
      role="img"
      aria-label={goal.title + ' jar, ' + Math.round(ratio * 100) + '% full'}
    >
      <defs>
        <clipPath id={id + 'glass'}>
          <path d={glass} />
        </clipPath>
        <linearGradient id={id + 'shine'}>
          <stop stopColor="var(--text)" stopOpacity="0" />
          <stop offset=".52" stopColor="var(--text)" stopOpacity=".92" />
          <stop offset="1" stopColor="var(--text)" stopOpacity="0" />
        </linearGradient>
        <symbol id={id + 'coin'} viewBox="-8 -8 16 16" overflow="visible">
          <circle
            r="7.5"
            fill="var(--coin)"
            stroke="var(--coin-edge)"
            strokeWidth="1.1"
          />
          <circle
            r="5.4"
            fill="none"
            stroke="var(--coin-edge)"
            strokeWidth=".8"
          />
          <path
            d="M-2 -2L1 0L-2 2M1 2H3"
            stroke="var(--coin-edge)"
            strokeWidth="1.1"
            fill="none"
          />
        </symbol>
      </defs>

      <g key={drop?.id} className={drop?.count ? 'jar-wobble' : ''}>
        <path d={glass} fill="var(--accent)" fillOpacity=".08" />
        <g clipPath={url('glass')}>
          {coins.map(({ x, y }, i) => (
            <use
              key={i}
              className={drop && i >= drop.previousCount ? 'jar-settle' : ''}
              href={coin}
              width="16"
              height="16"
              x={x - 8}
              y={y - 8}
            />
          ))}
          {drop?.shine && (
            <rect
              className="jar-glint"
              x="-50"
              y={surfaceY(ratio)}
              width="50"
              height={162 - surfaceY(ratio)}
              fill={url('shine')}
            />
          )}
        </g>
        <path d={glass} fill="none" stroke="currentColor" strokeWidth="3" />
        <path
          d="M20 70h7M20 94h10M20 118h7M20 142h10"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <rect
          x="29"
          y="23"
          width="90"
          height="15"
          rx="2"
          fill="var(--surface)"
          stroke="currentColor"
          strokeWidth="3"
        />
        <rect
          x="29"
          y="23"
          width="90"
          height="15"
          rx="2"
          fill="currentColor"
          opacity=".4"
        />
        <path
          d="M35 34H113"
          stroke="currentColor"
          strokeWidth="1.5"
          opacity=".65"
        />
        <rect x="55" y="26" width="38" height="5" rx="1" fill="var(--bg)" />
        {full && (
          <g className={'jar-overflow' + (drop?.count ? ' jar-settle' : '')}>
            {[54, 66, 78].map((x, i) => (
              <use
                key={x}
                href={coin}
                width="16"
                height="16"
                x={x}
                y={i === 1 ? 5 : 12}
              />
            ))}
            <path
              d="M102 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2Z M47 9l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"
              fill="var(--coin)"
            />
          </g>
        )}
        {drop &&
          coins.length > 0 &&
          Array.from({ length: drop.count }, (_, i) => {
            const landing = coins[coins.length - 1 - (i % coins.length)]
            return (
              <g
                key={i}
                className="coin-flight"
                style={
                  {
                    '--x': landing.x - 74 + 'px',
                    '--y': landing.y - 28 + 'px',
                    animationDelay: i * 68 + 'ms',
                  } as CSSProperties
                }
              >
                <path
                  d="M74 -6V19"
                  stroke="var(--coin)"
                  strokeDasharray="3 3"
                />
                <use href={coin} x="66" y="20" width="16" height="16" />
              </g>
            )
          })}
      </g>
      {marks.map((m) => {
        const y = surfaceY(m.target_value / goal.target_value)
        return (
          <g key={m.id}>
            <title>
              {m.title} · {m.target_value}
            </title>
            <path
              d={'M119 ' + y + 'h15'}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            {m.reached_at && (
              <circle
                cx="131"
                cy={y}
                r="3"
                fill="var(--coin)"
                stroke="currentColor"
              />
            )}
            <text x="137" y={y + 3.5} fontSize="10" fill="var(--ink)">
              {new Intl.NumberFormat(undefined, {
                notation: 'compact',
                maximumFractionDigits: 2,
              }).format(m.target_value)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
