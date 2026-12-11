import { PanelRenderer } from '@grafana/runtime';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { DataFrame, dateTime, dateTimeParse, LoadingState } from '@grafana/data';
import { RedisLatencyGraph } from './RedisLatencyGraph';

jest.mock('@grafana/runtime', () => ({
  ...jest.requireActual('@grafana/runtime'),
  PanelRenderer: jest.fn(() => <div data-testid="native-timeseries" />),
}));

/**
 * Latency Graph
 */
describe('RedisLatencyGraph', () => {
  const basePanelProps = {
    width: 400,
    height: 300,
    timeZone: 'browser' as const,
  };

  it('passes generated samples and visualization settings to the native timeseries panel', () => {
    const from = dateTime('2024-01-01T00:00:00Z');
    const to = dateTime('2024-01-01T00:01:00Z');
    const timeRange = { from, to, raw: { from, to } };
    render(
      <RedisLatencyGraph
        {...({} as any)}
        width={640}
        height={320}
        timeZone="utc"
        timeRange={timeRange}
        options={{ hideZero: true } as any}
        data={{ state: LoadingState.Loading, series: [], timeRange } as any}
        seriesMap={
          {
            get: [
              { time: from, value: 12 },
              { time: to, value: 24 },
            ],
          } as any
        }
      />
    );
    const props = jest.mocked(PanelRenderer).mock.calls.slice(-1)[0][0];
    expect(props).toMatchObject({
      pluginId: 'timeseries',
      title: '',
      width: 640,
      height: 320,
      timeZone: 'utc',
      options: {
        legend: { displayMode: 'list', placement: 'bottom', calcs: [], showLegend: true },
        tooltip: { mode: 'multi', sort: 'none' },
      },
      data: { state: LoadingState.Done },
    });
    const frame = props.data.series[0];
    expect([frame.fields[0].values.get(0), frame.fields[0].values.get(1)]).toEqual([1704067200000, 1704067260000]);
    expect([frame.fields[1].values.get(0), frame.fields[1].values.get(1)]).toEqual([12, 24]);
    expect(frame.fields[1].name).toBe('get');
    expect(frame.fields[1].config).toMatchObject({ unit: 'µs', custom: { fillOpacity: 20 } });
    expect(props.data.timeRange.from.valueOf()).toBe(1704067200000);
    expect(props.data.timeRange.to.valueOf()).toBe(1704067260000);
  });

  /**
   * getGraphSeries
   */
  describe('getGraphSeries', () => {
    it('Should return series for each command', () => {
      const seriesMap = {
        get: [
          {
            time: dateTime(),
            value: 0,
          },
          {
            time: dateTime(),
            value: 0,
          },
        ],
        info: [
          {
            time: dateTime(),
            value: 10,
          },
          {
            time: dateTime().add(10, 'seconds'),
            value: 20,
          },
        ],
      };
      const result: DataFrame[] = RedisLatencyGraph.getGraphDataFrame(seriesMap, false);
      expect(result[0].length).toEqual(2);
      expect(result[0].fields[0].values.length).toEqual(2);
      expect(result[1].length).toEqual(2);
    });

    it('Should remove zero series if hideZero=true', () => {
      const seriesMap = {
        get: [
          {
            time: dateTime(),
            value: 0,
          },
          {
            time: dateTime(),
            value: 0,
          },
        ],
        info: [
          {
            time: dateTime(),
            value: 10,
          },
          {
            time: dateTime().add(10, 'seconds'),
            value: 20,
          },
        ],
      };
      const result: DataFrame[] = RedisLatencyGraph.getGraphDataFrame(seriesMap, true);
      expect(result.length).toEqual(1);

      /**
       * SeriesIndex should be numerated by visible items not by all items
       */
      expect(result[0].length).toEqual(2);
      expect(result[0].fields[0].values.length).toEqual(2);
    });
  });

  /**
   * Get Time Range
   */
  describe('getTimeRange', () => {
    it('Should apply timeRange.raw.from and find series with the biggest items and take time', () => {
      const timeRange = {
        from: dateTime(),
        to: dateTime(),
        raw: {
          from: '6h',
          to: 'now',
        },
      };
      const result = RedisLatencyGraph.getTimeRange(timeRange, 'browser');
      expect(result.from.valueOf()).toEqual(dateTimeParse('6h').valueOf());
      expect(result.to.startOf('hour').valueOf()).toEqual(dateTime().startOf('hour').valueOf());
    });
  });

  /**
   * Getting new props
   */
  describe('Getting new props', () => {
    const renderComponent = (props: any = {}) => {
      const defaultProps = {
        ...basePanelProps,
        seriesMap: {},
        timeRange: { raw: { from: dateTime() } },
        options: { hideZero: true },
      };
      return render(<RedisLatencyGraph {...defaultProps} {...props} />);
    };

    it('Should update timeRange when gets a new seriesMap or timeRange', () => {
      const sharedProps = {
        seriesMap: { get: [{ time: dateTime(), value: 1 }] },
        timeRange: { raw: { from: dateTime() } },
        options: { hideZero: true },
        timeZone: 'browser' as const,
      };
      const currentTimeRange = RedisLatencyGraph.getDerivedStateFromProps(sharedProps as any).timeRange;
      const nextState = RedisLatencyGraph.getDerivedStateFromProps({
        ...sharedProps,
        seriesMap: { get: [{ time: dateTime(), value: 2 }] },
      } as any);
      expect(currentTimeRange !== nextState.timeRange).toBeTruthy();
    });

    it('Should return gathering results div if data frame is empty', () => {
      renderComponent({
        seriesMap: {},
        timeRange: { raw: { from: dateTime() } },
        options: { hideZero: true },
      });

      const gatheringMessage = screen.getByText('Gathering latency data...');
      expect(gatheringMessage).toBeInTheDocument();
    });

    it('Should return Time Series if data frame has data', () => {
      renderComponent({
        seriesMap: { get: [{ time: dateTime(), value: 1 }] },
        timeRange: { raw: { from: dateTime() } },
        options: { hideZero: true },
      });

      const mockTimeSeries = screen.getByTestId('native-timeseries');
      expect(mockTimeSeries).toBeInTheDocument();
    });
  });
});
