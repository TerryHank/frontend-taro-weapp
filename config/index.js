const config = {
  projectName: 'beadcraft-weapp',
  date: '2026-03-10',
  designWidth: 750,
  deviceRatio: {
    640: 2.34 / 2,
    750: 1,
    828: 1.81 / 2
  },
  sourceRoot: 'src',
  outputRoot: 'dist-weapp',
  plugins: ['@tarojs/plugin-html'],
  framework: 'react',
  compiler: 'webpack5',
  cache: {
    enable: false
  },
  env: {
    TARO_APP_API_BASE: JSON.stringify(process.env.TARO_APP_API_BASE || '')
  },
  mini: {
    postcss: {
      pxtransform: {
        enable: false
      },
      cssModules: {
        enable: false
      }
    }
  },
  h5: {
    publicPath: '/',
    staticDirectory: 'static',
    devServer: {
      port: 10086,
      proxy: {
        '/api': {
          target: 'https://beadcraft.cvalab.top',
          changeOrigin: true
        }
      }
    }
  }
}

module.exports = function (merge) {
  const taroEnv = process.env.TARO_ENV

  if (taroEnv === 'h5') {
    return merge({}, config, {
      outputRoot: 'dist-h5'
    })
  }

  if (taroEnv === 'weapp') {
    return merge({}, config, {
      outputRoot: 'dist-weapp'
    })
  }

  return merge({}, config, {})
}

