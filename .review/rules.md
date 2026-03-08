# Review Rules

## Стек
- Nuxt 3, Vue 3, Pinia, TanStack Query (внедряется постепенно)
- TypeScript строгий режим

---

## CRITICAL — блокирует мерж

- **Прямой вызов стора в компоненте-представлении** — только через композабл или контейнер
  ```ts
  // ❌
  const store = useCartStore() // в MerchantPopup.vue
  // ✅
  const { items } = useCartService() // через композабл
  ```

- **Сложная логика в компоненте** — выносить в композабл
  ```ts
  // ❌ fetch, вычисления, side effects прямо в setup()
  // ✅ const { data, isLoading } = useMerchantData(id)
  ```

- **TanStack Query без фабрики ключей**
  ```ts
  // ❌
  useQuery({ queryKey: ['merchant', id] })
  // ✅
  useQuery({ queryKey: merchantKeys.detail(id) })
  ```

---

## WARNING — технический долг

- **Относительные импорты для утилит** — использовать алиас `~/app/utils`
  ```ts
  // ❌
  import { formatDate } from '../../utils/formatDate'
  // ✅
  import { formatDate } from '~/app/utils/formatDate'
  ```

- **`TODO` без задачи** — каждый TODO должен сопровождаться ссылкой на тикет или создаётся отдельная задача
  ```ts
  // ❌ // TODO: fix this later
  // ✅ // TODO: [TASK-123] описание
  ```

- **`any` или `unknown`** — допускаются, но требуют ручной проверки ревьюером. Отметить как WARNING

---

## SUGGESTION — рекомендации

- **Композаблы без `MaybeRefOrGetter`** — если аргумент может быть реактивным, использовать `MaybeRefOrGetter`
  ```ts
  // ❌
  export function useMerchant(id: string) {}
  // ✅
  export function useMerchant(id: MaybeRefOrGetter<string>) {}
  ```

- **Комментарии объясняющие "что"** — допускаются только комментарии объясняющие "зачем" и "почему"
  ```ts
  // ❌ // получаем пользователя
  // ✅ // используем stale-while-revalidate чтобы не блокировать UI при навигации
  ```

- **Нарушение KISS / DRY / YAGNI** — указать конкретно что дублируется или усложнено без необходимости

---

## Архитектура компонентов

**Контейнеры** (название без суффикса или с контекстом, например `SearchMerchantMap`):
- Содержат бизнес-логику и обращения к сервисам
- Передают данные в представления через props

**Представления** (например `MerchantPopup`, `MerchantMarker`):
- Только props и emit, никакого стора и fetch
- Переиспользуемые, независимые от бизнес-логики

---

## PRAISE — отмечать хорошее

- Правильное использование фабрики ключей TanStack Query
- Хорошо изолированный композабл с `MaybeRefOrGetter`
- Чёткое разделение контейнер / представление
- Информативный комментарий объясняющий нетривиальное решение