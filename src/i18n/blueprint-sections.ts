export function blueprintSectionId(heading: string): 'rules' | 'procedure' | 'tips' | undefined {
  if (heading === 'rules' || heading.includes('规则')) return 'rules';
  if (heading === 'procedure' || heading.includes('流程')) return 'procedure';
  if (heading === 'tips' || heading.includes('注意')) return 'tips';
}
