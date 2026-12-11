import React, { PureComponent } from 'react';
import {
  DataFrame,
  DateTime,
  dateTimeParse,
  FieldColorModeId,
  FieldType,
  getDisplayProcessor,
  LoadingState,
  PanelProps,
  TimeRange,
  TimeZone,
  toDataFrame,
} from '@grafana/data';
import { config, PanelRenderer } from '@grafana/runtime';
import { colors } from '@grafana/ui';
import { PanelOptions, SeriesMap, SeriesValue } from '../../types';

/**
 * Graph Properties
 */
interface Props extends PanelProps<PanelOptions> {
  /**
   * Series
   *
   * @type {SeriesMap}
   */
  seriesMap: SeriesMap;
}

/**
 * State
 */
interface State {
  /**
   * Time Range
   *
   * @type {TimeRange}
   */
  timeRange: TimeRange;
}

/**
 * Redis Latency Panel Graph
 */
export class RedisLatencyGraph extends PureComponent<Props, State> {
  /**
   * Convert seriesMap to Data Frames
   * @param seriesMap
   * @param hideZero
   */
  static getGraphDataFrame(seriesMap: SeriesMap, hideZero: boolean): DataFrame[] {
    return Object.entries(seriesMap).reduce(
      (acc: DataFrame[], [command, seriesValues]: [string, SeriesValue[]], index) => {
        const { times, values, shouldBeHidden } = seriesValues.reduce(
          (acc: { times: DateTime[]; values: number[]; shouldBeHidden: boolean }, { time, value }) => {
            let shouldBeHidden = acc.shouldBeHidden;

            /**
             * Find no 0 value
             */
            if (shouldBeHidden && hideZero) {
              shouldBeHidden = value === 0;
            }

            return {
              times: acc.times.concat([time]),
              values: acc.values.concat([value]),
              shouldBeHidden,
            };
          },
          { times: [], values: [], shouldBeHidden: hideZero }
        );

        /**
         * Hide series if all values contain only 0
         */
        if (shouldBeHidden) {
          return acc;
        }

        /**
         * Color
         */
        const color = colors[index % colors.length];

        /**
         * Data Frame
         */
        const seriesDataFrame = toDataFrame({
          name: command,
          fields: [
            {
              type: FieldType.time,
              name: 'time',
              values: times.map((time) => time.valueOf()),
            },
            {
              type: FieldType.number,
              name: command,
              values,
              config: {
                unit: 'µs',
                color: {
                  fixedColor: color,
                  mode: FieldColorModeId.Fixed,
                },
                custom: {
                  gradientMode: 'hue',
                  showPoints: 'never',
                  fillOpacity: 20,
                },
              },
            },
          ],
        });

        /**
         * Fields
         */
        seriesDataFrame.fields = seriesDataFrame.fields.map((field) => ({
          ...field,
          display: getDisplayProcessor({ field, theme: config.theme2 }),
        }));

        return acc.concat(seriesDataFrame);
      },
      []
    );
  }

  /**
   * Get timeRange from timeRange.raw
   *
   * @param timeRange
   */
  static getTimeRange(timeRange: TimeRange, timeZone: TimeZone): TimeRange {
    let fromTime = dateTimeParse(timeRange.raw.from, { timeZone });
    const toTime = dateTimeParse(timeRange.raw.to, { timeZone });

    return {
      from: fromTime,
      to: toTime,
      raw: {
        from: timeRange.raw.from,
        to: toTime,
      },
    };
  }

  /**
   * State
   */
  state = {
    timeRange: RedisLatencyGraph.getTimeRange(this.props.timeRange, this.props.timeZone),
  };

  /**
   * getDerivedStateFromProps
   *
   * @param props
   */
  static getDerivedStateFromProps(props: Readonly<Props>) {
    return {
      timeRange: RedisLatencyGraph.getTimeRange(props.timeRange, props.timeZone),
    };
  }

  /**
   * Render
   */
  render() {
    const { width, height, seriesMap, options } = this.props;
    const { timeRange } = this.state;

    /**
     * Convert to Data Frames
     */
    const dataFrames = RedisLatencyGraph.getGraphDataFrame(seriesMap, options.hideZero);
    if (!dataFrames.length) {
      return <div>Gathering latency data...</div>;
    }

    /**
     * Return Time Series
     */
    return (
      <PanelRenderer
        pluginId="timeseries"
        title=""
        data={{
          ...this.props.data,
          state: LoadingState.Done,
          series: dataFrames,
          timeRange,
        }}
        width={width}
        height={height}
        options={{
          legend: { displayMode: 'list', placement: 'bottom', calcs: [], showLegend: true },
          tooltip: { mode: 'multi', sort: 'none' },
        }}
        timeZone={this.props.timeZone}
      />
    );
  }
}
