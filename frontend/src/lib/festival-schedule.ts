export type PlanDish = { id: string; title: string; path: string; prep: number; cook: number }
export type ScheduleTask = { dish: string; task: "Prep" | "Cook"; start: number; end: number }
export function buildSchedule(dishes: PlanDish[], serveAt: number): ScheduleTask[] {
  let cursor = serveAt - dishes.reduce((total, dish) => total + (dish.prep + dish.cook) * 60000, 0)
  const tasks: ScheduleTask[] = []
  for (const dish of dishes) {
    for (const [task, minutes] of [["Prep", dish.prep], ["Cook", dish.cook]] as const) {
      if (!minutes) continue
      const end = cursor + minutes * 60000
      tasks.push({ dish: dish.title, task, start: cursor, end })
      cursor = end
    }
  }
  return tasks
}
