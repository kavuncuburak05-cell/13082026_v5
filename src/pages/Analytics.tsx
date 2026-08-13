import { BarChart } from 'lucide-react';
import { Charts } from '../components/Charts';

export function Analytics() {
  return (
    <section>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <div className="inline-block mb-4">
            <span className="bg-green-100 text-green-700 px-4 py-2 rounded-full text-sm font-semibold flex items-center space-x-2 justify-center">
              <BarChart className="w-4 h-4" />
              <span>Analytics</span>
            </span>
          </div>
          <h2 className="text-4xl md:text-5xl font-bold text-slate-900 mb-4">
            Data Insights & Trends
          </h2>
          <p className="text-xl text-slate-600 max-w-2xl mx-auto">
            Visualize candidate data with interactive charts and comprehensive statistics
          </p>
        </div>
        <Charts />
      </div>
    </section>
  );
}
