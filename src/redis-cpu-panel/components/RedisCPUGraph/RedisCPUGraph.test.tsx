import { PanelRenderer } from '@grafana/runtime';
import { act, render, screen } from '@testing-library/react';
import React, { createRef } from 'react';
import { DataFrame, dateTime, dateTimeParse, LoadingState } from '@grafana/data';

jest.mock('@grafana/runtime', () => ({
  ...jest.requireActual('@grafana/runtime'),
  PanelRenderer: jest.fn(() => <div data-testid="native-timeseries" />),
}));

import { RedisCPUGraph } from './RedisCPUGraph';

/**
 * Table View
 */
describe('RedisCPUGraph', () => {
  it('passes generated samples and visualization settings to the native timeseries panel', () => {
    const from = dateTime('2024-01-01T00:00:00Z');
    const to = dateTime('2024-01-01T00:01:00Z');
    const timeRange = { from, to, raw: { from, to } };
    render(
      <RedisCPUGraph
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
    expect(frame.fields[1].config).toMatchObject({
      unit: 'percent',
      custom: { fillOpacity: 50, stacking: { mode: 'normal', group: 'stackA' } },
    });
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
      const result: DataFrame[] = RedisCPUGraph.getGraphDataFrame(seriesMap);
      expect(result[0].length).toEqual(2);
      expect(result[0].fields[0].values.length).toEqual(2);
      expect(result[1].length).toEqual(2);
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
      const result = RedisCPUGraph.getTimeRange(timeRange, 'browser');
      expect(result.from.valueOf()).toEqual(dateTimeParse('6h').valueOf());
      expect(result.to.startOf('hour').valueOf()).toEqual(dateTime().startOf('hour').valueOf());
    });
  });

  /**
   * Getting new props
   */
  describe('Getting new props', () => {
    function renderComponent(overrides: Record<string, unknown> = {}) {
      const { ref, ...rest } = overrides as { ref?: React.Ref<RedisCPUGraph> } & Record<string, unknown>;
      return render(<RedisCPUGraph ref={ref} width={400} height={300} timeZone="browser" {...(rest as any)} />);
    }

    it('Should update timeRange when gets a new seriesMap or timeRange', () => {
      const ref = createRef<RedisCPUGraph>();
      const { rerender } = renderComponent({
        ref,
        seriesMap: { get: [{ time: dateTime(), value: 1 }] },
        timeRange: { raw: { from: dateTime() } },
      });
      const currentTimeRange = ref.current!.state.timeRange;
      act(() => {
        rerender(
          <RedisCPUGraph
            {...({} as any)}
            ref={ref}
            width={400}
            height={300}
            timeZone="browser"
            seriesMap={{ get: [{ time: dateTime(), value: 2 }] } as any}
            timeRange={{ raw: { from: dateTime(), to: dateTime() } } as any}
          />
        );
      });
      expect(currentTimeRange !== ref.current!.state.timeRange).toBeTruthy();
    });

    it('Should return gathering results div if data frame is empty', () => {
      renderComponent({
        seriesMap: {},
        timeRange: { raw: { from: dateTime() } },
      });

      const gatheringMessage = screen.getByText('Gathering usage data...');
      expect(gatheringMessage).toBeInTheDocument();
    });

    it('Should return Time Series if data frame has data', () => {
      renderComponent({
        seriesMap: { get: [{ time: dateTime(), value: 1 }] },
        timeRange: { raw: { from: dateTime() } },
      });

      expect(screen.queryByText('Gathering usage data...')).not.toBeInTheDocument();
    });
  });
});
