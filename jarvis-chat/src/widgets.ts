import { NativeModules } from 'react-native';

const { WidgetDataModule } = NativeModules;

export function updateWidgetTodos(todosJson: string): void {
  if (WidgetDataModule) {
    WidgetDataModule.updateTodos(todosJson);
  }
}

export function updateWidgetExpenses(expensesJson: string): void {
  if (WidgetDataModule) {
    WidgetDataModule.updateExpenses(expensesJson);
  }
}
