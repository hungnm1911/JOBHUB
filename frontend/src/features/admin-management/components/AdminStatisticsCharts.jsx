import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Pie,
  PieChart,
  Cell,
  LabelList,
} from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import { toBreakdownRows, formatAdminNumber } from '../admin-presentation'

function formatTooltip(value, name, item) {
  return (
    <div className="flex w-full items-center justify-between gap-5">
      <span className="text-muted-foreground">
        {item.payload?.label ?? name}
      </span>
      <strong className="font-semibold tabular-nums">
        {formatAdminNumber(value)}
      </strong>
    </div>
  )
}
function BreakdownTable({ title, rows }) {
  return (
    <table className="sr-only">
      <caption>{title}</caption>
      <thead>
        <tr>
          <th scope="col">Trạng thái</th>
          <th scope="col">Số lượng</th>
          <th scope="col">Tỷ trọng</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.code}>
            <th scope="row">{row.label}</th>
            <td>{row.value}</td>
            <td>
              {row.percentage.toLocaleString('vi-VN', {
                maximumFractionDigits: 1,
              })}
              %
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
function Breakdown({ title, description, values, donut = false }) {
  const rows = toBreakdownRows(values)
  const total = rows.reduce((sum, row) => sum + row.value, 0)
  const config = Object.fromEntries(
    rows.map((row) => [row.key, { label: row.label, color: row.color }]),
  )
  return (
    <section className="admin-panel admin-chart-panel">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2>{title}</h2>
          <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
            {description}
          </p>
        </div>
        <span className="rounded-md bg-secondary px-2 py-1 text-xs font-medium tabular-nums">
          {formatAdminNumber(total)}
        </span>
      </div>
      {total === 0 ? (
        <div className="flex min-h-[250px] items-center justify-center text-sm text-muted-foreground">
          Chưa có dữ liệu để vẽ biểu đồ
        </div>
      ) : donut ? (
        <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row">
          <div className="relative w-full shrink-0 sm:w-[48%]">
            <ChartContainer
              config={config}
              className="mx-auto aspect-square min-h-[200px] max-w-[250px]"
            >
              <PieChart accessibilityLayer>
                <ChartTooltip
                  cursor={false}
                  content={
                    <ChartTooltipContent
                      nameKey="key"
                      formatter={formatTooltip}
                      hideLabel
                    />
                  }
                />
                <Pie
                  data={rows.filter((row) => row.value > 0)}
                  dataKey="value"
                  nameKey="label"
                  innerRadius="64%"
                  outerRadius="85%"
                  paddingAngle={3}
                  strokeWidth={0}
                  isAnimationActive={false}
                >
                  {rows
                    .filter((row) => row.value > 0)
                    .map((row) => (
                      <Cell key={row.key} fill={row.fill} />
                    ))}
                </Pie>
              </PieChart>
            </ChartContainer>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
            >
              <span className="text-[28px] font-semibold tracking-tight tabular-nums">
                {formatAdminNumber(total)}
              </span>
              <span className="mt-1 text-xs text-muted-foreground">
                Tổng cộng
              </span>
            </div>
          </div>
          <ul className="w-full space-y-4 sm:flex-1">
            {rows.map((row) => (
              <li
                className="flex min-w-0 items-center gap-2 text-xs"
                key={row.key}
              >
                <span
                  className="size-2 shrink-0 rounded-sm"
                  style={{ background: row.color }}
                />
                <span className="min-w-0 flex-1 leading-5 text-muted-foreground">
                  {row.label}
                </span>
                <span className="font-semibold tabular-nums">
                  {formatAdminNumber(row.value)}
                </span>
                <span className="w-10 text-right tabular-nums text-muted-foreground">
                  {row.percentage.toLocaleString('vi-VN', {
                    maximumFractionDigits: 0,
                  })}
                  %
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ChartContainer
          config={config}
          className="mt-5 h-[270px] w-full aspect-auto"
          initialDimension={{ width: 420, height: 270 }}
        >
          <BarChart
            accessibilityLayer
            data={rows}
            layout="vertical"
            margin={{ left: 0, right: 38, top: 4, bottom: 0 }}
          >
            <CartesianGrid horizontal={false} strokeDasharray="3 3" />
            <XAxis
              type="number"
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value) => formatAdminNumber(value)}
            />
            <YAxis
              dataKey="label"
              type="category"
              tickLine={false}
              axisLine={false}
              width={123}
              tick={{ fontSize: 12 }}
            />
            <ChartTooltip
              cursor={{ fill: 'var(--secondary)' }}
              content={
                <ChartTooltipContent
                  hideLabel
                  nameKey="key"
                  formatter={formatTooltip}
                />
              }
            />
            <Bar
              dataKey="value"
              radius={[0, 5, 5, 0]}
              maxBarSize={23}
              isAnimationActive={false}
            >
              {rows.map((row) => (
                <Cell key={row.key} fill={row.fill} />
              ))}
              <LabelList
                dataKey="value"
                position="right"
                formatter={formatAdminNumber}
                className="fill-foreground"
                fontSize={12}
              />
            </Bar>
          </BarChart>
        </ChartContainer>
      )}
      <BreakdownTable title={title} rows={rows} />
    </section>
  )
}
function AdminStatisticsCharts({ stats }) {
  return (
    <div className="grid min-w-0 gap-5 xl:grid-cols-2">
      <Breakdown
        title="Vai trò người dùng"
        description="Cơ cấu tài khoản theo vai trò trên nền tảng"
        values={stats.users.byActorType}
        donut
      />
      <Breakdown
        title="Trạng thái tài khoản"
        description="Phân bố vòng đời của tài khoản User"
        values={stats.users.byStatus}
      />
      <Breakdown
        title="Phê duyệt doanh nghiệp"
        description="Bao gồm cả hồ sơ chưa gửi xét duyệt"
        values={stats.companies.byApprovalStatus}
      />
      <Breakdown
        title="Hoạt động doanh nghiệp"
        description="Tách biệt với trạng thái phê duyệt hồ sơ"
        values={stats.companies.byOperationalStatus}
        donut
      />
      <Breakdown
        title="Trạng thái Job"
        description="Số Job hiện tại ở từng trạng thái"
        values={stats.jobs.byStatus}
      />
      <Breakdown
        title="Trạng thái Application"
        description="Số hồ sơ ứng tuyển ở từng trạng thái"
        values={stats.applications.byStatus}
      />
    </div>
  )
}
export default AdminStatisticsCharts
