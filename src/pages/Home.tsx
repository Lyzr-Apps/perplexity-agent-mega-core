import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Search,
  Loader2,
  TrendingUp,
  PieChart as PieChartIcon,
  BarChart as BarChartIcon,
  Download,
  RefreshCw,
  ChevronUp,
  ChevronDown
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'

// Agent IDs from workflow.json
const DATA_RETRIEVAL_AGENT_ID = "696fbeb61d92f5e2dd2278c8"
const CHART_GENERATION_AGENT_ID = "696fbed51d92f5e2dd2278cc"

// TypeScript interfaces based on ACTUAL test response structures

interface VotingAuthority {
  sole: number
  shared: number
  none: number
}

interface Holding {
  security_name: string
  cusip: string
  market_value: number
  shares: number
  share_type: string
  investment_discretion: string
  voting_authority: VotingAuthority
}

interface FilingMetadata {
  cik: string
  filing_date: string
  period_of_report: string
  filer_name: string
}

interface DataRetrievalResult {
  filing_metadata: FilingMetadata
  holdings: Holding[]
  total_holdings_count: number
  total_market_value: number
}

interface TopHolding {
  rank: number
  security_name: string
  cusip: string
  market_value: number
  percentage_of_portfolio: number
  shares: number | null
}

interface ConcentrationMetrics {
  top_10_percentage: number
  top_20_percentage: number | null
  herfindahl_index: number
}

interface ValueDistribution {
  bucket: string
  count: number
  total_value: number
}

interface ChartData {
  top_holdings_bar_chart: {
    labels: string[]
    values: number[]
  }
  concentration_pie_chart: {
    labels: string[]
    values: number[]
  }
}

interface SummaryStats {
  total_holdings: number
  total_market_value: number
  average_holding_size: number
  median_holding_size: number
}

interface ChartGenerationResult {
  top_holdings: TopHolding[]
  concentration_metrics: ConcentrationMetrics
  value_distribution: ValueDistribution[]
  chart_data: ChartData
  summary_stats: SummaryStats
}

type SortField = 'security_name' | 'market_value' | 'shares' | 'cusip'
type SortDirection = 'asc' | 'desc'

// Utility function to format currency
const formatCurrency = (value: number): string => {
  if (value >= 1e9) {
    return `$${(value / 1e9).toFixed(2)}B`
  } else if (value >= 1e6) {
    return `$${(value / 1e6).toFixed(2)}M`
  } else if (value >= 1e3) {
    return `$${(value / 1e3).toFixed(2)}K`
  }
  return `$${value.toFixed(2)}`
}

// Utility function to format large numbers
const formatNumber = (value: number): string => {
  return value.toLocaleString('en-US')
}

// FilingInfoCard component
function FilingInfoCard({ metadata }: { metadata: FilingMetadata }) {
  return (
    <Card className="bg-[#1a1f36] border-[#3b82f6]/30">
      <CardHeader>
        <CardTitle className="text-white text-xl">Filing Information</CardTitle>
        <CardDescription className="text-gray-400">Latest 13F Filing Details</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-gray-400">Company Name</p>
            <p className="text-white font-semibold">{metadata.filer_name}</p>
          </div>
          <div>
            <p className="text-sm text-gray-400">CIK Number</p>
            <p className="text-white font-semibold">{metadata.cik}</p>
          </div>
          <div>
            <p className="text-sm text-gray-400">Filing Date</p>
            <p className="text-white font-semibold">{metadata.filing_date}</p>
          </div>
          <div>
            <p className="text-sm text-gray-400">Report Period</p>
            <p className="text-white font-semibold">{metadata.period_of_report}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ConcentrationMetricsCards component
function ConcentrationMetricsCards({
  metrics,
  totalValue,
  holdingsCount
}: {
  metrics: ConcentrationMetrics
  totalValue: number
  holdingsCount: number
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <Card className="bg-[#1a1f36] border-[#3b82f6]/30">
        <CardHeader className="pb-3">
          <CardDescription className="text-gray-400">Total AUM</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-bold text-white">{formatCurrency(totalValue)}</p>
        </CardContent>
      </Card>

      <Card className="bg-[#1a1f36] border-[#3b82f6]/30">
        <CardHeader className="pb-3">
          <CardDescription className="text-gray-400">Total Holdings</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-bold text-white">{holdingsCount}</p>
        </CardContent>
      </Card>

      <Card className="bg-[#1a1f36] border-[#3b82f6]/30">
        <CardHeader className="pb-3">
          <CardDescription className="text-gray-400">Top 10 Concentration</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-bold text-[#3b82f6]">{metrics.top_10_percentage}%</p>
        </CardContent>
      </Card>

      <Card className="bg-[#1a1f36] border-[#3b82f6]/30">
        <CardHeader className="pb-3">
          <CardDescription className="text-gray-400">Herfindahl Index</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-bold text-white">{metrics.herfindahl_index.toFixed(4)}</p>
        </CardContent>
      </Card>
    </div>
  )
}

// TopHoldingsBarChart component (using CSS bars)
function TopHoldingsBarChart({ data }: { data: ChartData['top_holdings_bar_chart'] }) {
  const maxValue = Math.max(...data.values)

  return (
    <Card className="bg-[#1a1f36] border-[#3b82f6]/30">
      <CardHeader>
        <div className="flex items-center gap-2">
          <BarChartIcon className="w-5 h-5 text-[#3b82f6]" />
          <CardTitle className="text-white">Top Holdings by Value</CardTitle>
        </div>
        <CardDescription className="text-gray-400">Top 10 positions by market value</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {data.labels.map((label, index) => {
            const value = data.values[index]
            const percentage = (value / maxValue) * 100

            return (
              <div key={index} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-white font-medium">{label}</span>
                  <span className="text-gray-400">{formatCurrency(value)}</span>
                </div>
                <div className="h-8 bg-gray-800 rounded-md overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#3b82f6] to-[#2563eb] flex items-center px-3 transition-all duration-500"
                    style={{ width: `${percentage}%` }}
                  >
                    <span className="text-white text-xs font-semibold">
                      {percentage.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

// ConcentrationPieChart component (CSS pie chart approximation)
function ConcentrationPieChart({ data }: { data: ChartData['concentration_pie_chart'] }) {
  const colors = ['#3b82f6', '#60a5fa', '#93c5fd']

  return (
    <Card className="bg-[#1a1f36] border-[#3b82f6]/30">
      <CardHeader>
        <div className="flex items-center gap-2">
          <PieChartIcon className="w-5 h-5 text-[#3b82f6]" />
          <CardTitle className="text-white">Portfolio Concentration</CardTitle>
        </div>
        <CardDescription className="text-gray-400">Distribution by holdings rank</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="relative w-48 h-48 rounded-full overflow-hidden">
              {data.values.map((value, index) => {
                const prevSum = data.values.slice(0, index).reduce((a, b) => a + b, 0)
                const rotation = (prevSum / 100) * 360
                const slice = (value / 100) * 360

                return (
                  <div
                    key={index}
                    className="absolute inset-0"
                    style={{
                      background: colors[index],
                      clipPath: `polygon(50% 50%, ${50 + 50 * Math.cos((rotation - 90) * Math.PI / 180)}% ${50 + 50 * Math.sin((rotation - 90) * Math.PI / 180)}%, ${50 + 50 * Math.cos((rotation + slice - 90) * Math.PI / 180)}% ${50 + 50 * Math.sin((rotation + slice - 90) * Math.PI / 180)}%)`,
                    }}
                  />
                )
              })}
            </div>
          </div>

          <div className="space-y-2">
            {data.labels.map((label, index) => (
              <div key={index} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-sm"
                    style={{ backgroundColor: colors[index] }}
                  />
                  <span className="text-white text-sm">{label}</span>
                </div>
                <span className="text-gray-400 text-sm">{data.values[index]}%</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ValueDistributionChart component
function ValueDistributionChart({ data }: { data: ValueDistribution[] }) {
  const maxCount = Math.max(...data.map(d => d.count))

  return (
    <Card className="bg-[#1a1f36] border-[#3b82f6]/30">
      <CardHeader>
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-[#3b82f6]" />
          <CardTitle className="text-white">Value Distribution</CardTitle>
        </div>
        <CardDescription className="text-gray-400">Holdings distribution by value bucket</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {data.map((item, index) => {
            const percentage = (item.count / maxCount) * 100

            return (
              <div key={index} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-white font-medium">{item.bucket}</span>
                  <div className="text-right">
                    <div className="text-gray-400">{item.count} holdings</div>
                    <div className="text-xs text-gray-500">{formatCurrency(item.total_value)}</div>
                  </div>
                </div>
                <Progress value={percentage} className="h-2" />
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

// HoldingsTable component
function HoldingsTable({
  holdings,
  sortable = true
}: {
  holdings: Holding[]
  sortable?: boolean
}) {
  const [sortField, setSortField] = useState<SortField>('market_value')
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc')

  const handleSort = (field: SortField) => {
    if (!sortable) return

    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDirection('desc')
    }
  }

  const sortedHoldings = [...holdings].sort((a, b) => {
    let aVal: string | number = a[sortField]
    let bVal: string | number = b[sortField]

    if (typeof aVal === 'string') {
      aVal = aVal.toLowerCase()
      bVal = (bVal as string).toLowerCase()
    }

    if (sortDirection === 'asc') {
      return aVal > bVal ? 1 : -1
    } else {
      return aVal < bVal ? 1 : -1
    }
  })

  const SortIcon = ({ field }: { field: SortField }) => {
    if (!sortable || sortField !== field) return null
    return sortDirection === 'asc' ?
      <ChevronUp className="w-4 h-4 inline ml-1" /> :
      <ChevronDown className="w-4 h-4 inline ml-1" />
  }

  return (
    <Card className="bg-[#1a1f36] border-[#3b82f6]/30">
      <CardHeader>
        <CardTitle className="text-white">Holdings Details</CardTitle>
        <CardDescription className="text-gray-400">
          Complete portfolio overview ({holdings.length} holdings)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[500px]">
          <Table>
            <TableHeader>
              <TableRow className="border-gray-700 hover:bg-transparent">
                <TableHead
                  className={`text-gray-300 ${sortable ? 'cursor-pointer hover:text-white' : ''}`}
                  onClick={() => handleSort('security_name')}
                >
                  Security Name <SortIcon field="security_name" />
                </TableHead>
                <TableHead
                  className={`text-gray-300 ${sortable ? 'cursor-pointer hover:text-white' : ''}`}
                  onClick={() => handleSort('cusip')}
                >
                  CUSIP <SortIcon field="cusip" />
                </TableHead>
                <TableHead
                  className={`text-gray-300 text-right ${sortable ? 'cursor-pointer hover:text-white' : ''}`}
                  onClick={() => handleSort('market_value')}
                >
                  Market Value <SortIcon field="market_value" />
                </TableHead>
                <TableHead
                  className={`text-gray-300 text-right ${sortable ? 'cursor-pointer hover:text-white' : ''}`}
                  onClick={() => handleSort('shares')}
                >
                  Shares <SortIcon field="shares" />
                </TableHead>
                <TableHead className="text-gray-300">Type</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedHoldings.map((holding, index) => (
                <TableRow key={index} className="border-gray-700 hover:bg-gray-800/50">
                  <TableCell className="text-white font-medium">
                    {holding.security_name}
                  </TableCell>
                  <TableCell className="text-gray-400 font-mono text-sm">
                    {holding.cusip}
                  </TableCell>
                  <TableCell className="text-white text-right font-semibold">
                    {formatCurrency(holding.market_value)}
                  </TableCell>
                  <TableCell className="text-gray-400 text-right">
                    {formatNumber(holding.shares)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[#3b82f6] border-[#3b82f6]/50">
                      {holding.share_type}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}

// Main Home component
export default function Home() {
  const [cikInput, setCikInput] = useState('')
  const [loadingData, setLoadingData] = useState(false)
  const [loadingCharts, setLoadingCharts] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [dataResponse, setDataResponse] = useState<NormalizedAgentResponse | null>(null)
  const [chartResponse, setChartResponse] = useState<NormalizedAgentResponse | null>(null)

  const filingData = dataResponse?.result as DataRetrievalResult | undefined
  const chartData = chartResponse?.result as ChartGenerationResult | undefined

  const handleFetchData = async () => {
    if (!cikInput.trim()) {
      setError('Please enter a valid CIK number')
      return
    }

    setLoadingData(true)
    setError(null)
    setDataResponse(null)
    setChartResponse(null)

    try {
      const result = await callAIAgent(
        `Fetch the latest 13F filing data for CIK: ${cikInput}`,
        DATA_RETRIEVAL_AGENT_ID
      )

      if (result.success && result.response) {
        setDataResponse(result.response)
        if (result.response.status === 'error') {
          setError(result.response.message || 'Failed to fetch data')
        }
      } else {
        setError(result.error || 'Failed to fetch 13F data')
      }
    } catch (e) {
      setError('Network error occurred')
    } finally {
      setLoadingData(false)
    }
  }

  const handleGenerateCharts = async () => {
    if (!filingData) return

    setLoadingCharts(true)
    setError(null)

    try {
      // Prepare holdings data for chart generation
      const holdingsText = filingData.holdings
        .slice(0, 10)
        .map((h, i) => `${i + 1}. ${h.security_name} ${formatCurrency(h.market_value)}`)
        .join(', ')

      const message = `Generate chart data and metrics for this portfolio: ${holdingsText}. Total AUM: ${formatCurrency(filingData.total_market_value)}, ${filingData.total_holdings_count} holdings.`

      const result = await callAIAgent(
        message,
        CHART_GENERATION_AGENT_ID
      )

      if (result.success && result.response) {
        setChartResponse(result.response)
        if (result.response.status === 'error') {
          setError(result.response.message || 'Failed to generate charts')
        }
      } else {
        setError(result.error || 'Failed to generate charts')
      }
    } catch (e) {
      setError('Network error occurred')
    } finally {
      setLoadingCharts(false)
    }
  }

  const handleExportCSV = () => {
    if (!filingData) return

    const headers = ['Security Name', 'CUSIP', 'Market Value', 'Shares', 'Share Type']
    const rows = filingData.holdings.map(h => [
      h.security_name,
      h.cusip,
      h.market_value.toString(),
      h.shares.toString(),
      h.share_type
    ])

    const csv = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n')

    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `13F_${filingData.filing_metadata.cik}_${filingData.filing_metadata.filing_date}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleReset = () => {
    setCikInput('')
    setDataResponse(null)
    setChartResponse(null)
    setError(null)
  }

  return (
    <div className="min-h-screen bg-[#1a1f36] text-white">
      {/* Header */}
      <header className="border-b border-gray-700 bg-[#0f1729]">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#3b82f6] rounded-lg flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">13F Filing Analyzer</h1>
                <p className="text-sm text-gray-400">SEC Institutional Holdings Analysis</p>
              </div>
            </div>

            {filingData && (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportCSV}
                  className="border-[#3b82f6] text-[#3b82f6] hover:bg-[#3b82f6]/10"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export CSV
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleReset}
                  className="border-gray-600 text-gray-300 hover:bg-gray-700"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  New Search
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-8">
        {/* Search Section */}
        {!filingData && (
          <div className="max-w-2xl mx-auto">
            <Card className="bg-[#0f1729] border-[#3b82f6]/30">
              <CardHeader className="text-center">
                <CardTitle className="text-3xl text-white">Search 13F Filings</CardTitle>
                <CardDescription className="text-gray-400 text-lg">
                  Enter a CIK number to retrieve institutional holdings data
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="cik" className="text-gray-300">CIK Number</Label>
                  <div className="flex gap-2">
                    <Input
                      id="cik"
                      type="text"
                      placeholder="e.g., 0001067983 (Berkshire Hathaway)"
                      value={cikInput}
                      onChange={(e) => setCikInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleFetchData()}
                      className="bg-[#1a1f36] border-gray-600 text-white placeholder:text-gray-500 flex-1"
                      disabled={loadingData}
                    />
                    <Button
                      onClick={handleFetchData}
                      disabled={loadingData}
                      className="bg-[#3b82f6] hover:bg-[#2563eb] text-white px-8"
                    >
                      {loadingData ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Fetching...
                        </>
                      ) : (
                        <>
                          <Search className="w-4 h-4 mr-2" />
                          Fetch Data
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {error && (
                  <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-md">
                    <p className="text-red-400 text-sm">{error}</p>
                  </div>
                )}

                <div className="pt-4 border-t border-gray-700">
                  <p className="text-sm text-gray-400 mb-2">Example CIK Numbers:</p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { name: 'Berkshire Hathaway', cik: '0001067983' },
                      { name: 'Vanguard', cik: '0000102909' },
                      { name: 'BlackRock', cik: '0001086364' }
                    ].map(({ name, cik }) => (
                      <Button
                        key={cik}
                        variant="outline"
                        size="sm"
                        onClick={() => setCikInput(cik)}
                        className="border-gray-600 text-gray-300 hover:bg-gray-700 text-xs"
                      >
                        {name}
                      </Button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Data Display Section */}
        {filingData && (
          <div className="space-y-6">
            {/* Filing Info */}
            <FilingInfoCard metadata={filingData.filing_metadata} />

            {/* Summary Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="bg-[#1a1f36] border-[#3b82f6]/30">
                <CardHeader className="pb-3">
                  <CardDescription className="text-gray-400">Total Market Value</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-[#3b82f6]">
                    {formatCurrency(filingData.total_market_value)}
                  </p>
                </CardContent>
              </Card>

              <Card className="bg-[#1a1f36] border-[#3b82f6]/30">
                <CardHeader className="pb-3">
                  <CardDescription className="text-gray-400">Total Holdings</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-white">
                    {filingData.total_holdings_count}
                  </p>
                </CardContent>
              </Card>

              <Card className="bg-[#1a1f36] border-[#3b82f6]/30">
                <CardHeader className="pb-3">
                  <CardDescription className="text-gray-400">Filing Status</CardDescription>
                </CardHeader>
                <CardContent>
                  <Badge className="bg-green-500/20 text-green-400 border-green-500/50">
                    Data Retrieved
                  </Badge>
                </CardContent>
              </Card>
            </div>

            {/* Holdings Table */}
            <HoldingsTable holdings={filingData.holdings} />

            {/* Generate Charts Button */}
            {!chartData && (
              <div className="flex justify-center pt-4">
                <Button
                  onClick={handleGenerateCharts}
                  disabled={loadingCharts}
                  size="lg"
                  className="bg-[#3b82f6] hover:bg-[#2563eb] text-white px-12"
                >
                  {loadingCharts ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Generating Charts...
                    </>
                  ) : (
                    <>
                      <BarChartIcon className="w-5 h-5 mr-2" />
                      Generate Charts & Analysis
                    </>
                  )}
                </Button>
              </div>
            )}

            {/* Charts Section */}
            {chartData && (
              <>
                <Separator className="bg-gray-700" />

                <div className="pt-4">
                  <h2 className="text-2xl font-bold text-white mb-6">Portfolio Analysis</h2>

                  {/* Concentration Metrics */}
                  <ConcentrationMetricsCards
                    metrics={chartData.concentration_metrics}
                    totalValue={chartData.summary_stats.total_market_value}
                    holdingsCount={chartData.summary_stats.total_holdings}
                  />

                  {/* Charts Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
                    <TopHoldingsBarChart data={chartData.chart_data.top_holdings_bar_chart} />
                    <ConcentrationPieChart data={chartData.chart_data.concentration_pie_chart} />
                  </div>

                  {/* Value Distribution */}
                  <div className="mt-6">
                    <ValueDistributionChart data={chartData.value_distribution} />
                  </div>

                  {/* Top Holdings Table */}
                  <div className="mt-6">
                    <Card className="bg-[#1a1f36] border-[#3b82f6]/30">
                      <CardHeader>
                        <CardTitle className="text-white">Top Holdings Breakdown</CardTitle>
                        <CardDescription className="text-gray-400">
                          Ranked by portfolio percentage
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <Table>
                          <TableHeader>
                            <TableRow className="border-gray-700 hover:bg-transparent">
                              <TableHead className="text-gray-300">Rank</TableHead>
                              <TableHead className="text-gray-300">Security Name</TableHead>
                              <TableHead className="text-gray-300 text-right">Market Value</TableHead>
                              <TableHead className="text-gray-300 text-right">Portfolio %</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {chartData.top_holdings.map((holding) => (
                              <TableRow key={holding.rank} className="border-gray-700 hover:bg-gray-800/50">
                                <TableCell className="text-white font-semibold">
                                  #{holding.rank}
                                </TableCell>
                                <TableCell className="text-white font-medium">
                                  {holding.security_name}
                                </TableCell>
                                <TableCell className="text-white text-right font-semibold">
                                  {formatCurrency(holding.market_value)}
                                </TableCell>
                                <TableCell className="text-right">
                                  <Badge className="bg-[#3b82f6]/20 text-[#3b82f6] border-[#3b82f6]/50">
                                    {holding.percentage_of_portfolio}%
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-700 mt-12">
        <div className="container mx-auto px-6 py-4">
          <p className="text-center text-gray-500 text-sm">
            Data sourced from SEC EDGAR | Analysis powered by AI agents
          </p>
        </div>
      </footer>
    </div>
  )
}
