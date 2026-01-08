/**
 * Simple test version - to check if React is working
 */
function App() {
  return (
    <div style={{ padding: '50px', background: '#f0f0f0', minHeight: '100vh' }}>
      <h1 style={{ color: '#333', fontSize: '32px' }}>Menu Import Tool</h1>
      <p style={{ color: '#666', fontSize: '18px', marginTop: '20px' }}>
        If you see this, React is working!
      </p>
      <button
        onClick={() => alert('Button works!')}
        style={{
          marginTop: '20px',
          padding: '10px 20px',
          background: '#007bff',
          color: 'white',
          border: 'none',
          borderRadius: '5px',
          cursor: 'pointer'
        }}
      >
        Test Button
      </button>
    </div>
  );
}

export default App;


