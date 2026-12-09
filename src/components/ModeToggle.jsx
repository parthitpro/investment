import React from 'react'
import { Tabs, TabsList, TabsTrigger } from './ui/index.jsx'

export default function ModeToggle({ mode, onChange }) {
  return (
    <Tabs value={mode} onValueChange={onChange}>
      <TabsList>
        <TabsTrigger value="forward">📈 Plan forward</TabsTrigger>
        <TabsTrigger value="goal">🎯 Reach a goal</TabsTrigger>
      </TabsList>
    </Tabs>
  )
}
